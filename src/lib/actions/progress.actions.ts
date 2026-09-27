'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'
import {
  actionError,
  requireActiveUser,
  requireSuperAdmin,
  requireAssignedTeacherOrAdmin,
} from '@/lib/auth/authorization'
import { z } from 'zod'

const uuidSchema = z.string().uuid()

export async function markModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  try {
    const parsedLearnerId = uuidSchema.safeParse(learnerId)
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedLearnerId.success || !parsedModuleId.success) {
      return { success: false, error: 'Invalid learner or module ID.' }
    }

    const { adminClient, user } = await requireAssignedTeacherOrAdmin(
      parsedLearnerId.data,
      parsedModuleId.data
    )

    const completedAt = new Date().toISOString()
    const { data: existing, error: existingError } = await adminClient
      .from('learner_progress')
      .select('status, started_at')
      .eq('learner_id', parsedLearnerId.data)
      .eq('module_id', parsedModuleId.data)
      .maybeSingle()

    if (existingError) throw existingError

    if (existing?.status === 'completed') {
      return { success: true, data: undefined }
    }

    const { error } = await adminClient
      .from('learner_progress')
      .upsert({
        learner_id: parsedLearnerId.data,
        module_id: parsedModuleId.data,
        status: 'completed',
        started_at: existing?.started_at || completedAt,
        completed_at: completedAt,
        marked_by: user.id,
      }, { onConflict: 'learner_id,module_id' })

    if (error) throw error

    await logEvent(parsedLearnerId.data, 'module_completed', 'modules', parsedModuleId.data, {
      marked_by: user.id,
      learner_initiated: false,
    })

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    revalidatePath(`/teacher/learners/${parsedLearnerId.data}`)
    revalidatePath('/admin')
    revalidatePath('/admin/analytics')
    revalidatePath('/admin/tracking')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[markModuleComplete]', err)
    return { success: false, error: actionError(err, 'Operation failed. Please try again.') }
  }
}

export async function unmarkModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  try {
    const parsedLearnerId = uuidSchema.safeParse(learnerId)
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedLearnerId.success || !parsedModuleId.success) {
      return { success: false, error: 'Invalid learner or module ID.' }
    }

    const { adminClient, user } = await requireAssignedTeacherOrAdmin(
      parsedLearnerId.data,
      parsedModuleId.data
    )

    const { data: existing, error: existingError } = await adminClient
      .from('learner_progress')
      .select('status, started_at')
      .eq('learner_id', parsedLearnerId.data)
      .eq('module_id', parsedModuleId.data)
      .maybeSingle()

    if (existingError) throw existingError

    if (!existing || existing.status !== 'completed') {
      return { success: true, data: undefined }
    }

    const { error } = await adminClient
      .from('learner_progress')
      .update({
        status: existing.started_at ? 'in_progress' : 'not_started',
        completed_at: null,
        marked_by: null,
      })
      .eq('learner_id', parsedLearnerId.data)
      .eq('module_id', parsedModuleId.data)

    if (error) throw error

    await logEvent(parsedLearnerId.data, 'module_updated', 'modules', parsedModuleId.data, {
      action: 'unmarked_complete',
      unmarked_by: user.id,
    })

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    revalidatePath(`/teacher/learners/${parsedLearnerId.data}`)
    revalidatePath('/admin')
    revalidatePath('/admin/analytics')
    revalidatePath('/admin/tracking')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[unmarkModuleComplete]', err)
    return { success: false, error: actionError(err, 'Operation failed. Please try again.') }
  }
}

export async function markModuleInProgress(moduleId: string, skipRevalidate = false): Promise<ActionResult> {
  try {
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedModuleId.success) return { success: false, error: 'Invalid module ID.' }

    const { user } = await requireActiveUser()
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { data: moduleData, error: moduleError } = await adminClient
      .from('modules')
      .select('id, is_published, deleted_at')
      .eq('id', parsedModuleId.data)
      .maybeSingle()

    if (moduleError) throw moduleError
    if (!moduleData || !moduleData.is_published || moduleData.deleted_at) {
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

export async function logPdfDownload(moduleId: string, teacherId?: string): Promise<ActionResult> {
  try {
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedModuleId.success) return { success: false, error: 'Invalid module ID.' }

    const { user } = await requireActiveUser()

    if (teacherId) {
      const { autoAssignTeacher } = await import('./teacher.actions')
      const result = await autoAssignTeacher(teacherId)
      if (!result.success) return result
    }

    await logEvent(user.id, 'pdf_downloaded', 'modules', parsedModuleId.data, { teacher_id: teacherId || null })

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

export async function assignTeacherToModule(learnerId: string, moduleId: string, teacherId: string): Promise<ActionResult> {
  try {
    const parsedLearnerId = uuidSchema.safeParse(learnerId)
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    const parsedTeacherId = teacherId ? uuidSchema.safeParse(teacherId) : { success: true, data: '' }
    if (!parsedLearnerId.success || !parsedModuleId.success || !parsedTeacherId.success) {
      return { success: false, error: 'Invalid learner, module, or teacher ID.' }
    }

    await requireSuperAdmin()

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    if (parsedTeacherId.data) {
      const { data: teacher, error: teacherError } = await adminClient
        .from('users')
        .select('id, role, is_active, deleted_at')
        .eq('id', parsedTeacherId.data)
        .maybeSingle()

      if (teacherError) throw teacherError
      if (!teacher || !teacher.is_active || teacher.deleted_at || !['admin', 'super_admin'].includes(teacher.role)) {
        return { success: false, error: 'Selected teacher is not available.' }
      }
    }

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
        .update({ teacher_id: parsedTeacherId.data || null })
        .eq('id', existing.id)
      if (error) throw error
    } else {
      const { error } = await adminClient
        .from('learner_progress')
        .insert({
          learner_id: parsedLearnerId.data,
          module_id: parsedModuleId.data,
          teacher_id: parsedTeacherId.data || null,
          status: 'not_started'
        })
      if (error) throw error
    }

    const { revalidatePath } = await import('next/cache');
    revalidatePath(`/admin/users/${parsedLearnerId.data}`)
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[assignTeacherToModule]', err)
    return { success: false, error: actionError(err, 'Failed to update teacher') }
  }
}
