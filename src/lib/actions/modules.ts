'use server'

import { requirePermission, actionError } from '@/lib/auth/authorization'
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
  estimated_minutes: z.coerce.number().int().positive().optional(),
  reminder_days: z.coerce.number().int().positive().optional(),
  parent_id: z.string().uuid().optional().nullable(),
  module_group: z.string().trim().max(100).optional().nullable(),
})

/**
 * Authorization Helpers
 */
async function requireCurriculumPermission(): Promise<{ error?: string; supabase: SupabaseClient; userId: string }> {
  const supabase = await createServerClient()
  try {
    const { user } = await requirePermission('manage_curriculum')
    return { supabase, userId: user.id }
  } catch (error) {
    return { error: actionError(error), supabase, userId: '' }
  }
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

/** Group existing lessons into a named Module without changing their IDs. */
export async function saveTrackModuleGroup(
  trackId: string,
  previousGroup: string | null,
  name: string,
  lessonIds: string[]
): Promise<ActionResult<void>> {
  const auth = await requireCurriculumPermission()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  if (!z.string().uuid().safeParse(trackId).success ||
      !z.array(z.string().uuid()).max(500).safeParse(lessonIds).success ||
      name.trim().length > 100) {
    return { success: false, error: 'Invalid Module selection' }
  }

  try {
    const { error } = await supabase.rpc('save_track_module_group', {
      target_track_id: trackId,
      previous_group: previousGroup,
      new_group: name.trim(),
      lesson_ids: lessonIds,
    })
    if (error) {
      console.error('[saveTrackModuleGroup]', error)
      if (error.code === 'PGRST202' || error.code === '42883') {
        return { success: false, error: 'Module grouping is unavailable until its database migration is applied' }
      }
      if (error.code === '42501') {
        return { success: false, error: 'Curriculum permission required' }
      }
      return { success: false, error: error.code === '22023' ? error.message : 'Could not save Module' }
    }
    await logEvent(userId, 'module_updated', 'modules', trackId, {
      action: 'module_group_updated', previous_group: previousGroup, module_group: name.trim(),
      lesson_count: lessonIds.length,
    })
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${trackId}`)
    revalidatePath('/learner/modules')
    revalidatePath('/learner')
    return { success: true, data: undefined }
  } catch (error) {
    console.error('[saveTrackModuleGroup]', error)
    return { success: false, error: 'Could not save Module' }
  }
}

export async function createModule(input: z.infer<typeof moduleSchema>): Promise<ActionResult<{ id: string }>> {
  const auth = await requireCurriculumPermission()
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
        module_group: input.parent_id ? input.module_group?.trim() || null : null,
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
  const auth = await requireCurriculumPermission()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  try {
    const { error } = await supabase
      .from('modules')
      .update({
        ...input,
        ...(input.parent_id === null ? { module_group: null } :
          input.module_group !== undefined ? { module_group: input.module_group?.trim() || null } : {}),
      })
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
  const auth = await requireCurriculumPermission()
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

/** Archive a Lesson without deleting its sessions, progress, notes, or order. */
export async function setLessonArchived(id: string, archived: boolean): Promise<ActionResult<void>> {
  const auth = await requireCurriculumPermission()
  if (auth.error) return { success: false, error: auth.error }
  if (!z.string().uuid().safeParse(id).success) return { success: false, error: 'Invalid lesson ID' }

  try {
    const { data, error } = await auth.supabase.from('modules')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id).not('parent_id', 'is', null).is('deleted_at', null)
      .select('id').maybeSingle()
    if (error) throw error
    if (!data) return { success: false, error: 'Lesson not found' }
    await logEvent(auth.userId, 'module_updated', 'modules', id, { action: archived ? 'archived' : 'unarchived' })
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${id}`)
    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    return { success: true, data: undefined }
  } catch (error) {
    console.error('[setLessonArchived]', error)
    return { success: false, error: 'Could not update lesson archive status' }
  }
}

/** Hide a Track from learners while keeping it available to curriculum admins. */
export async function setTrackHidden(id: string, hidden: boolean): Promise<ActionResult<void>> {
  const auth = await requireCurriculumPermission()
  if (auth.error) return { success: false, error: auth.error }
  if (!z.string().uuid().safeParse(id).success) return { success: false, error: 'Invalid track ID' }

  try {
    const { data, error } = await auth.supabase.from('modules')
      .update({ hidden_at: hidden ? new Date().toISOString() : null })
      .eq('id', id).is('parent_id', null).is('deleted_at', null)
      .select('id').maybeSingle()
    if (error) throw error
    if (!data) return { success: false, error: 'Track not found' }
    await logEvent(auth.userId, 'module_updated', 'modules', id, { action: hidden ? 'hidden' : 'shown' })
    revalidatePath('/admin/modules')
    revalidatePath(`/admin/modules/${id}`)
    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    return { success: true, data: undefined }
  } catch (error) {
    console.error('[setTrackHidden]', error)
    return { success: false, error: 'Could not update track visibility' }
  }
}

export async function reorderModules(moduleIds: string[]): Promise<ActionResult<void>> {
  const auth = await requireCurriculumPermission()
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
  const auth = await requireCurriculumPermission()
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
  const auth = await requireCurriculumPermission()
  if (auth.error) return { success: false, error: auth.error }
  const { supabase, userId } = auth

  try {
    // 1. Roll over existing versions of the SAME language
    const updateQuery = supabase
      .from('module_versions')
      .update({ is_current: false })
      .eq('module_id', moduleId)
      .eq('language', language)

    await updateQuery

    // 2. Synchronize new version
    const { error } = await supabase
      .from('module_versions')
      .insert({
        module_id: moduleId,
        storage_path: storagePath,
        file_name: fileName,
        version: version,
        language,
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
  const auth = await requireCurriculumPermission()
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
