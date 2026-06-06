'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import { z } from 'zod'
import type { ActionResult } from '@/lib/types/app.types'

const moduleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  category: z.string().optional(),
  estimated_minutes: z.number().int().positive().optional(),
})

async function requireAdmin() {
  const supabase = await createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return { error: 'Unauthenticated' }

  // Use the is_admin() function to avoid recursive policy issues
  const { data: isAdmin } = await supabase.rpc('is_admin')
  
  if (!isAdmin) {
    // Fallback check if RPC isn't available or fails
    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', session.user.id)
      .single()
    
    if (!caller || caller.role !== 'admin') {
      return { error: 'Unauthorized' }
    }
  }

  return { supabase, userId: session.user.id }
}

export async function getModules() {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('modules')
    .select('*, module_versions(*)')
    .is('deleted_at', null)
    .order('module_order', { ascending: true })
  
  return data || []
}

export async function createModule(input: z.infer<typeof moduleSchema>): Promise<ActionResult<{ id: string }>> {
  const { error: authError, supabase, userId } = await requireAdmin()
  if (authError || !supabase || !userId) return { success: false, error: authError ?? 'Unauthorized' }

  try {
    // 1. Get current max order
    const { data: maxOrderData } = await supabase
      .from('modules')
      .select('module_order')
      .order('module_order', { ascending: false })
      .limit(1)
    
    const nextOrder = (maxOrderData?.[0]?.module_order || 0) + 1

    // 2. Insert module
    const { data, error } = await supabase
      .from('modules')
      .insert({
        ...input,
        module_order: nextOrder,
        is_published: false // Default to draft
      })
      .select()
      .single()

    if (error) throw error

    await logEvent(userId, 'module_created', 'modules', data.id)
    revalidatePath('/admin/modules')
    
    return { success: true, data: { id: data.id } }
  } catch (err) {
    console.error('[createModule]', err)
    return { success: false, error: 'Failed to create module' }
  }
}

export async function deleteModule(id: string): Promise<ActionResult<void>> {
  const { error: authError, supabase, userId } = await requireAdmin()
  if (authError || !supabase || !userId) return { success: false, error: authError ?? 'Unauthorized' }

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
    return { success: false, error: 'Failed to delete module' }
  }
}

export async function getPresignedUploadUrl(
  moduleId: string, 
  version: number, 
  fileName: string
): Promise<ActionResult<{ signedUrl: string; path: string }>> {
  const { error: authError, supabase } = await requireAdmin()
  if (authError || !supabase) return { success: false, error: authError ?? 'Unauthorized' }

  const path = `modules/${moduleId}/${version}/${fileName}`
  
  const { data, error } = await supabase.storage
    .from('study-notes')
    .createSignedUploadUrl(path)

  if (error) {
    console.error('[getPresignedUploadUrl]', error)
    return { success: false, error: 'Failed to generate upload URL' }
  }

  return { 
    success: true, 
    data: { 
      signedUrl: data.signedUrl, 
      path: path 
    } 
  }
}

export async function createModuleVersion(
  moduleId: string, 
  storagePath: string, 
  version: number,
  fileName: string
): Promise<ActionResult<void>> {
  const { error: authError, supabase, userId } = await requireAdmin()
  if (authError || !supabase || !userId) return { success: false, error: authError ?? 'Unauthorized' }

  try {
    // 1. Mark current versions as not current
    await supabase
      .from('module_versions')
      .update({ is_current: false })
      .eq('module_id', moduleId)

    // 2. Insert new version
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

    // 3. Update module to published if it wasn't
    await supabase.from('modules').update({ is_published: true }).eq('id', moduleId)

    await logEvent(userId, 'pdf_uploaded', 'modules', moduleId, { version, path: storagePath })
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${moduleId}`)
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[createModuleVersion]', err)
    return { success: false, error: 'Failed to save module version' }
  }
}

export async function reorderModules(moduleIds: string[]): Promise<ActionResult<void>> {
  const { error: authError, supabase, userId } = await requireAdmin()
  if (authError || !supabase || !userId) return { success: false, error: authError ?? 'Unauthorized' }

  try {
    for (let i = 0; i < moduleIds.length; i++) {
      const { error } = await supabase
        .from('modules')
        .update({ module_order: i + 1 })
        .eq('id', moduleIds[i])
      
      if (error) throw error
    }

    await logEvent(userId, 'module_updated', 'modules', null, { action: 'reordered' })
    revalidatePath('/admin/modules')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[reorderModules]', err)
    return { success: false, error: 'Failed to reorder modules' }
  }
}
