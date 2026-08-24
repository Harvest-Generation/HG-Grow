'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'
import {
  actionError,
  requireActiveUser,
  requireAdmin,
  requireAssignedTeacherOrAdmin,
} from '@/lib/auth/authorization'
import { z } from 'zod'

const uuidSchema = z.string().uuid()

type ProgressRpc = {
  (
    fn: 'start_module_atomic',
    args: { actor_id: string; target_module_id: string }
  ): Promise<{ data: { status?: string } | null; error: { message: string } | null }>
  (
    fn: 'complete_module_atomic',
    args: { actor_id: string; target_learner_id: string; target_module_id: string }
  ): Promise<{ data: { status?: string } | null; error: { message: string } | null }>
  (
    fn: 'reopen_module_atomic',
    args: { actor_id: string; target_learner_id: string; target_module_id: string }
  ): Promise<{ data: { status?: string } | null; error: { message: string } | null }>
  (
    fn: 'save_reflection_atomic',
    args: { actor_id: string; target_module_id: string; reflection_notes: string }
  ): Promise<{ data: { status?: string } | null; error: { message: string } | null }>
}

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

    const rpc = adminClient.rpc as unknown as ProgressRpc
    const { error } = await rpc('complete_module_atomic', {
      actor_id: user.id,
      target_learner_id: parsedLearnerId.data,
      target_module_id: parsedModuleId.data,
    })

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

    const rpc = adminClient.rpc as unknown as ProgressRpc
    const { error } = await rpc('reopen_module_atomic', {
      actor_id: user.id,
      target_learner_id: parsedLearnerId.data,
      target_module_id: parsedModuleId.data,
    })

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

    const { supabase, user } = await requireActiveUser()
    const rpc = supabase.rpc as unknown as ProgressRpc
    const { data, error } = await rpc('start_module_atomic', {
      actor_id: user.id,
      target_module_id: parsedModuleId.data,
    })

    if (error) throw error

    await logEvent(
      user.id,
      data?.status === 'in_progress' ? 'module_started' : 'module_opened',
      'modules',
      parsedModuleId.data,
      { current_status: data?.status || null }
    )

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

    const { supabase, user } = await requireActiveUser()
    const rpc = supabase.rpc as unknown as ProgressRpc
    const { error } = await rpc('save_reflection_atomic', {
      actor_id: user.id,
      target_module_id: parsedModuleId.data,
      reflection_notes: reflection,
    })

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

    await requireAdmin()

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

    await requireAdmin()

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    if (parsedTeacherId.data) {
      const { data: teacher, error: teacherError } = await adminClient
        .from('users')
        .select('id, role, is_active, deleted_at')
        .eq('id', parsedTeacherId.data)
        .maybeSingle()

      if (teacherError) throw teacherError
      if (!teacher || !teacher.is_active || teacher.deleted_at || !['teacher', 'admin'].includes(teacher.role)) {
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
