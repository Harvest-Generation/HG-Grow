'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import { z } from 'zod'
import type { ActionResult } from '@/lib/types/app.types'
import { actionError, requireAdmin } from '@/lib/auth/authorization'

/**
 * Validation Schemas
 */
const moduleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  module_code: z.string().optional(),
  description: z.string().optional(),
  estimated_minutes: z.coerce.number().int().positive().optional(),
  reminder_days: z.coerce.number().int().positive().optional(),
  parent_id: z.string().uuid().optional().nullable(),
})

type JsonObject = Record<string, unknown>

type TransactionalModuleRpc = {
  (
    fn: 'create_module_atomic',
    args: {
      actor_id: string
      module_title: string
      module_code?: string | null
      module_description?: string | null
      estimated_minutes?: number | null
      reminder_days?: number | null
      parent_module_id?: string | null
    }
  ): Promise<{ data: JsonObject | null; error: { message: string } | null }>
  (
    fn: 'reorder_modules_atomic',
    args: {
      actor_id: string
      parent_module_id: string | null
      ordered_module_ids: string[]
    }
  ): Promise<{ data: JsonObject | null; error: { message: string } | null }>
  (
    fn: 'finalize_module_version_atomic',
    args: {
      actor_id: string
      target_module_id: string
      target_storage_path: string
      target_file_name: string
      target_language: 'en' | 'zh'
    }
  ): Promise<{ data: JsonObject | null; error: { message: string } | null }>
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
  try {
    const parsed = moduleSchema.safeParse(input)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const { supabase, admin } = await requireAdmin()
    const rpc = supabase.rpc as unknown as TransactionalModuleRpc
    const { data, error } = await rpc('create_module_atomic', {
      actor_id: admin.id,
      module_title: parsed.data.title,
      module_code: parsed.data.module_code || null,
      module_description: parsed.data.description || null,
      estimated_minutes: parsed.data.estimated_minutes || null,
      reminder_days: parsed.data.reminder_days || null,
      parent_module_id: parsed.data.parent_id || null,
    })

    if (error) throw error
    const moduleId = data?.id
    if (typeof moduleId !== 'string') throw new Error('Module creation did not return an ID')

    await logEvent(admin.id, 'module_created', 'modules', moduleId)
    revalidatePath('/admin/modules')
    
    return { success: true, data: { id: moduleId } }
  } catch (err) {
    console.error('[createModule]', err)
    return { success: false, error: actionError(err, 'Database transaction failed') }
  }
}

export async function updateModule(id: string, input: Partial<z.infer<typeof moduleSchema>>): Promise<ActionResult<void>> {
  try {
    const { supabase, admin } = await requireAdmin()
    const { error } = await supabase
      .from('modules')
      .update(input)
      .eq('id', id)

    if (error) throw error

    await logEvent(admin.id, 'module_updated', 'modules', id)
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${id}`)
    
    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[updateModule]', err)
    return { success: false, error: 'Database update failed' }
  }
}

export async function deleteModule(id: string): Promise<ActionResult<void>> {
  try {
    const { supabase, admin } = await requireAdmin()
    const { error } = await supabase
      .from('modules')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw error

    await logEvent(admin.id, 'module_updated', 'modules', id, { action: 'deleted' })
    revalidatePath('/admin/modules')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteModule]', err)
    return { success: false, error: 'Failed to archive module' }
  }
}

export async function reorderModules(moduleIds: string[]): Promise<ActionResult<void>> {
  try {
    const parsedIds = z.array(z.string().uuid()).min(1).safeParse(moduleIds)
    if (!parsedIds.success) return { success: false, error: 'Invalid module order payload.' }

    const { supabase, admin } = await requireAdmin()
    const { data: firstModule, error: firstError } = await supabase
      .from('modules')
      .select('parent_id')
      .eq('id', parsedIds.data[0])
      .maybeSingle()

    if (firstError) throw firstError
    if (!firstModule) return { success: false, error: 'Module not found.' }

    const rpc = supabase.rpc as unknown as TransactionalModuleRpc
    const { error } = await rpc('reorder_modules_atomic', {
      actor_id: admin.id,
      parent_module_id: firstModule.parent_id,
      ordered_module_ids: parsedIds.data,
    })

    if (error) throw error

    await logEvent(admin.id, 'module_updated', 'modules', undefined, { action: 'reordered' })
    revalidatePath('/admin/modules')
    revalidatePath('/learner/modules')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[reorderModules]', err)
    return { success: false, error: actionError(err, 'Sequence synchronization failed') }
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
  const { supabase } = await requireAdmin()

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
  try {
    void version
    const { supabase, admin } = await requireAdmin()
    const rpc = supabase.rpc as unknown as TransactionalModuleRpc
    const { data, error } = await rpc('finalize_module_version_atomic', {
      actor_id: admin.id,
      target_module_id: moduleId,
      target_storage_path: storagePath,
      target_file_name: fileName,
      target_language: language,
    })

    if (error) throw error

    await logEvent(admin.id, 'pdf_uploaded', 'modules', moduleId, {
      version: data?.version,
      path: storagePath,
      language,
      already_finalized: Boolean(data?.alreadyFinalized),
    })
    
    // 4. Batch revalidation
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${moduleId}`)
    revalidatePath('/learner/modules')
    revalidatePath('/learner')
    
    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[createModuleVersion]', err)
    return { success: false, error: actionError(err, err.message || 'Notes synchronization failed') }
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
  try {
    const { supabase } = await requireAdmin()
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
