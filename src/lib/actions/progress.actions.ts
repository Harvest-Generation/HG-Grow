'use server'

import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'
import {
  AuthorizationError,
  actionError,
  requireActiveUser,
  requireAdmin,
  requireSuperAdmin,
} from '@/lib/auth/authorization'
import { z } from 'zod'

const uuidSchema = z.string().uuid()

// Manual completion is authorized, written and audited in one database
// transaction (set_module_completion) with completion_method = manual_admin.
async function setModuleCompletion(scope: string, learnerId: string, moduleId: string, completed: boolean): Promise<ActionResult> {
  try {
    const parsedLearnerId = uuidSchema.safeParse(learnerId)
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedLearnerId.success || !parsedModuleId.success) {
      return { success: false, error: 'Invalid learner or module ID.' }
    }

    const { supabase } = await requireAdmin()
    const { error } = await supabase.rpc('set_module_completion', {
      target_learner_id: parsedLearnerId.data,
      target_module_id: parsedModuleId.data,
      completed,
    })
    if (error) {
      if (error.code === '42501') throw new AuthorizationError('FORBIDDEN', 'Learner access denied')
      throw error
    }

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    revalidatePath(`/admin/learners/${parsedLearnerId.data}`)
    revalidatePath('/admin')
    revalidatePath('/admin/analytics')
    revalidatePath('/admin/tracking')
    revalidatePath('/admin/sessions', 'layout')

    return { success: true, data: undefined }
  } catch (err) {
    console.error(`[${scope}]`, err)
    return { success: false, error: actionError(err, 'Operation failed. Please try again.') }
  }
}

export async function markModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  return setModuleCompletion('markModuleComplete', learnerId, moduleId, true)
}

export async function unmarkModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  return setModuleCompletion('unmarkModuleComplete', learnerId, moduleId, false)
}

export async function markModuleInProgress(moduleId: string, skipRevalidate = false): Promise<ActionResult> {
  try {
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedModuleId.success) return { success: false, error: 'Invalid module ID.' }

    const { user, supabase } = await requireActiveUser()
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { data: moduleData, error: moduleError } = await adminClient
      .from('modules')
      .select('id, is_published, deleted_at, archived_at')
      .eq('id', parsedModuleId.data)
      .maybeSingle()

    if (moduleError) throw moduleError
    const { data: visible } = await supabase.rpc('curriculum_item_visible', { target_module_id: parsedModuleId.data })
    if (!moduleData || !moduleData.is_published || moduleData.deleted_at || moduleData.archived_at || !visible) {
      return { success: false, error: 'Module is not available.' }
    }

    // Starting a module is a state transition. Re-opening it must not reset
    // started_at or create duplicate module_started events.
    const { data: existing, error: existingError } = await adminClient
      .from('learner_progress')
      .select('status')
      .eq('learner_id', user.id)
      .eq('module_id', parsedModuleId.data)
      .maybeSingle()

    if (existingError) throw existingError

    if (existing?.status === 'completed' || existing?.status === 'in_progress') {
      await logEvent(user.id, 'module_opened', 'modules', parsedModuleId.data, {
        current_status: existing.status,
      })
      return { success: true, data: undefined }
    }

    const { error } = await adminClient
      .from('learner_progress')
      .upsert({
        learner_id: user.id,
        module_id: parsedModuleId.data,
        status: 'in_progress',
        started_at: new Date().toISOString(),
      }, { onConflict: 'learner_id,module_id' })

    if (error) throw error

    await logEvent(user.id, 'module_started', 'modules', parsedModuleId.data)

    if (!skipRevalidate) {
      revalidatePath('/learner')
      revalidatePath('/learner/modules')
      revalidatePath('/learner/progress')
    }
    revalidatePath('/admin')
    revalidatePath('/admin/analytics')
    revalidatePath('/admin/tracking')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[markModuleInProgress]', err)
    return { success: false, error: actionError(err, 'Operation failed.') }
  }
}

export async function logPdfDownload(moduleId: string): Promise<ActionResult> {
  try {
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedModuleId.success) return { success: false, error: 'Invalid module ID.' }

    const { user } = await requireActiveUser()
    await logEvent(user.id, 'pdf_downloaded', 'modules', parsedModuleId.data)

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[logPdfDownload]', err)
    return { success: false, error: actionError(err, 'Failed to log download.') }
  }
}

export async function saveModuleReflection(moduleId: string, reflection: string): Promise<ActionResult> {
  try {
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedModuleId.success) return { success: false, error: 'Invalid module ID.' }

    const { user } = await requireActiveUser()
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { error } = await adminClient
      .from('learner_progress')
      .update({ notes: reflection })
      .eq('learner_id', user.id)
      .eq('module_id', parsedModuleId.data)

    if (error) throw error

    revalidatePath(`/learner/modules/${parsedModuleId.data}`)
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[saveModuleReflection]', err)
    return { success: false, error: actionError(err, 'Failed to save reflection.') }
  }
}

export async function updateModuleCohort(learnerId: string, moduleId: string, cohortLabel: string): Promise<ActionResult> {
  try {
    const parsedLearnerId = uuidSchema.safeParse(learnerId)
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedLearnerId.success || !parsedModuleId.success) {
      return { success: false, error: 'Invalid learner or module ID.' }
    }

    await requireSuperAdmin()

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // check if progress exists
    const { data: existing } = await adminClient
      .from('learner_progress')
      .select('id')
      .eq('learner_id', parsedLearnerId.data)
      .eq('module_id', parsedModuleId.data)
      .maybeSingle()

    if (existing) {
      const { error } = await adminClient
        .from('learner_progress')
        .update({ cohort_label: cohortLabel || null })
        .eq('id', existing.id)
      if (error) throw error
    } else {
      const { error } = await adminClient
        .from('learner_progress')
        .insert({
          learner_id: parsedLearnerId.data,
          module_id: parsedModuleId.data,
          status: 'not_started',
          cohort_label: cohortLabel || null
        })
      if (error) throw error
    }

    revalidatePath(`/admin/users/${parsedLearnerId.data}`)
    revalidatePath('/admin/tracking')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateModuleCohort]', err)
    return { success: false, error: actionError(err, 'Failed to update cohort') }
  }
}
