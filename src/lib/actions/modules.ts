'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import { z } from 'zod'
import type { ActionResult } from '@/lib/types/app.types'
import { SupabaseClient, createClient as createAdminClient } from '@supabase/supabase-js'

/**
 * Validation Schemas
 */
const moduleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  module_code: z.string().optional(),
  description: z.string().optional(),
  category: z.string().min(1, 'Category is required'),
  estimated_minutes: z.coerce.number().int().positive().optional(),
  reminder_days: z.coerce.number().int().positive().optional(),
  parent_id: z.string().uuid().optional().nullable(),
})

/**
 * Authorization Helpers
 */
async function requireAdmin(): Promise<{ error?: string; supabase: SupabaseClient; userId: string }> {
  const supabase = await createServerClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  
  if (userError || !user) {
    return { error: 'Unauthenticated', supabase, userId: '' }
  }

  // RPC-based check to prevent RLS recursion
  const { data: isAdmin } = await (supabase.rpc as any)('is_admin')
  
  if (!isAdmin) {
    const { data: profile } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()
    
    if (profile?.role !== 'admin') {
      return { error: 'Unauthorized', supabase, userId: user.id }
    }
  }

  return { supabase, userId: user.id }
}

/**
 * Module Management
 */
export async function getModules() {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .is('deleted_at', null)
    .is('parent_id', null)
    .order('module_order', { ascending: true })
  
  return data || []
}

export async function getAllActiveModules() {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .is('deleted_at', null)
    .order('module_order', { ascending: true })
  
  return data || []
}

export async function getLessons(parentId: string) {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .is('deleted_at', null)
    .eq('parent_id', parentId)
    .order('module_order', { ascending: true })
  
  return data || []
}

export async function createModule(input: z.infer<typeof moduleSchema>): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  try {
    let orderQuery = supabase
      .from('modules')
      .select('module_order')
      .order('module_order', { ascending: false })
      .limit(1)
      
    if (input.parent_id) {
      orderQuery = orderQuery.eq('parent_id', input.parent_id)
    } else {
      orderQuery = orderQuery.is('parent_id', null)
    }
    
    const { data: maxOrderData } = await orderQuery
    
    const nextOrder = (maxOrderData?.[0]?.module_order || 0) + 1

    const { data, error } = await supabase
      .from('modules')
      .insert({
        ...input,
        module_order: nextOrder,
        is_published: input.parent_id ? false : true
      })
      .select()
      .single()

    if (error) throw error

    await logEvent(userId, 'module_created', 'modules', data.id)
    revalidatePath('/admin/modules')
    
    return { success: true, data: { id: data.id } }
  } catch (err: any) {
    console.error('[createModule]', err)
    return { success: false, error: 'Database transaction failed' }
  }
}

export async function updateModule(id: string, input: Partial<z.infer<typeof moduleSchema>>): Promise<ActionResult<void>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  try {
    const { error } = await supabase
      .from('modules')
      .update(input)
      .eq('id', id)

    if (error) throw error

    await logEvent(userId, 'module_updated', 'modules', id)
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${id}`)
    
    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[updateModule]', err)
    return { success: false, error: 'Database update failed' }
  }
}

export async function deleteModule(id: string): Promise<ActionResult<void>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  try {
    const { error } = await supabase
      .from('modules')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw error

    await logEvent(userId, 'module_updated', 'modules', id, { action: 'deleted' })
    revalidatePath('/admin/modules')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteModule]', err)
    return { success: false, error: 'Failed to archive module' }
  }
}

export async function reorderModules(moduleIds: string[]): Promise<ActionResult<void>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { userId } = auth

  try {
    const adminSupabase = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    for (let i = 0; i < moduleIds.length; i++) {
      const { error } = await adminSupabase
        .from('modules')
        .update({ module_order: i + 1 })
        .eq('id', moduleIds[i])
      
      if (error) throw error
    }

    await logEvent(userId, 'module_updated', 'modules', undefined, { action: 'reordered' })
    revalidatePath('/admin/modules')
    revalidatePath('/learner/modules')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[reorderModules]', err)
    return { success: false, error: 'Sequence synchronization failed' }
  }
}

/**
 * Notes (PDF) Management
 */
export async function getPresignedUploadUrl(
  moduleId: string, 
  version: number, 
  fileName: string,
  language: 'en' | 'zh' = 'en'
): Promise<ActionResult<{ signedUrl: string; path: string }>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase } = auth

  const timestamp = Date.now()
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_')
  const path = `modules/${moduleId}/${language}/${version}/${timestamp}-${sanitizedFileName}`
  
  const { data, error } = await supabase.storage
    .from('study-notes')
    .createSignedUploadUrl(path)

  if (error) {
    console.error('[getPresignedUploadUrl]', error)
    return { success: false, error: 'Storage link generation failed' }
  }

  return { success: true, data: { signedUrl: data.signedUrl, path } }
}

export async function createModuleVersion(
  moduleId: string, 
  storagePath: string, 
  version: number,
  fileName: string,
  language: 'en' | 'zh' = 'en'
): Promise<ActionResult<void>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  try {
    // 1. Roll over existing versions of the SAME language
    let updateQuery = supabase
      .from('module_versions')
      .update({ is_current: false })
      .eq('module_id', moduleId)

    if (language === 'zh') {
      updateQuery = updateQuery.like('storage_path', '%/zh/%')
    } else {
      updateQuery = updateQuery.not('storage_path', 'like', '%/zh/%')
    }

    await updateQuery

    // 2. Synchronize new version
    const { error } = await supabase
      .from('module_versions')
      .insert({
        module_id: moduleId,
        storage_path: storagePath,
        file_name: fileName,
        version: version,
        is_current: true
      })

    if (error) throw error

    // 3. Auto-publish module on successful notes attachment
    await supabase.from('modules').update({ is_published: true }).eq('id', moduleId)

    await logEvent(userId, 'pdf_uploaded', 'modules', moduleId, { version, path: storagePath, language })
    
    // 4. Batch revalidation
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${moduleId}`)
    revalidatePath('/learner/modules')
    revalidatePath('/learner')
    
    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[createModuleVersion]', err)
    return { success: false, error: err.message || 'Notes synchronization failed' }
  }
}

/**
 * Category Management
 */
export async function getCategories() {
  const supabase = await createServerClient()
  // Bypass type generation check for the new categories table
  const { data, error } = await (supabase as any).from('categories')
    .select('*')
    .order('name', { ascending: true })
  
  if (error) {
    console.error('[getCategories]', error)
    return []
  }
  return data
}

export async function createCategory(name: string): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase } = auth

  try {
    const { data, error } = await (supabase as any).from('categories')
      .insert({ name })
      .select()
      .single()

    if (error) throw error
    revalidatePath('/admin/modules')
    return { success: true, data: { id: data.id } }
  } catch (err: any) {
    console.error('[createCategory]', err)
    return { success: false, error: 'Category creation failed' }
  }
}
