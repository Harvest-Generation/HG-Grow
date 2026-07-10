'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'

export async function markModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    const canUpdateLearner =
      learnerId === user.id || caller?.role === 'admin' || caller?.role === 'teacher'
    if (!canUpdateLearner) return { success: false, error: 'Unauthorized' }

    const completedAt = new Date().toISOString()
    const { data: existing } = await supabase
      .from('learner_progress')
      .select('status')
      .eq('learner_id', learnerId)
      .eq('module_id', moduleId)
      .maybeSingle()

    if (existing?.status === 'completed') {
      return { success: true, data: undefined }
    }

    const { error } = await supabase
      .from('learner_progress')
      .upsert({
        learner_id: learnerId,
        module_id: moduleId,
        status: 'completed',
        completed_at: completedAt,
        marked_by: user.id,
      }, { onConflict: 'learner_id,module_id' })

    if (error) throw error

    await logEvent(learnerId, 'module_completed', 'modules', moduleId, {
      marked_by: user.id,
      learner_initiated: learnerId === user.id,
    })

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    revalidatePath(`/teacher/learners/${learnerId}`)
    revalidatePath('/admin')
    revalidatePath('/admin/analytics')
    revalidatePath('/admin/tracking')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[markModuleComplete]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function unmarkModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    const canUpdateLearner = caller?.role === 'admin' || caller?.role === 'teacher'
    if (!canUpdateLearner) return { success: false, error: 'Unauthorized to unmark completion' }

    const { data: existing } = await supabase
      .from('learner_progress')
      .select('status, started_at')
      .eq('learner_id', learnerId)
      .eq('module_id', moduleId)
      .maybeSingle()

    if (!existing || existing.status !== 'completed') {
      return { success: true, data: undefined }
    }

    const { error } = await supabase
      .from('learner_progress')
      .update({
        status: existing.started_at ? 'in_progress' : 'not_started',
        completed_at: null,
        marked_by: null,
      })
      .eq('learner_id', learnerId)
      .eq('module_id', moduleId)

    if (error) throw error

    await logEvent(learnerId, 'module_updated', 'modules', moduleId, {
      action: 'unmarked_complete',
      unmarked_by: user.id,
    })

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    revalidatePath(`/teacher/learners/${learnerId}`)
    revalidatePath('/admin')
    revalidatePath('/admin/analytics')
    revalidatePath('/admin/tracking')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[unmarkModuleComplete]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function markModuleInProgress(moduleId: string, skipRevalidate = false): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    // Starting a module is a state transition. Re-opening it must not reset
    // started_at or create duplicate module_started events.
    const { data: existing } = await supabase
      .from('learner_progress')
      .select('status')
      .eq('learner_id', user.id)
      .eq('module_id', moduleId)
      .maybeSingle()

    if (existing?.status === 'completed' || existing?.status === 'in_progress') {
      await logEvent(user.id, 'module_opened', 'modules', moduleId, {
        current_status: existing.status,
      })
      return { success: true, data: undefined }
    }

    const { error } = await supabase
      .from('learner_progress')
      .upsert({
        learner_id: user.id,
        module_id: moduleId,
        status: 'in_progress',
        started_at: new Date().toISOString(),
      }, { onConflict: 'learner_id,module_id' })

    if (error) throw error

    await logEvent(user.id, 'module_started', 'modules', moduleId)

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
    return { success: false, error: 'Operation failed.' }
  }
}

export async function logPdfDownload(moduleId: string, teacherId?: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    if (teacherId) {
      const { autoAssignTeacher } = await import('./teacher.actions')
      await autoAssignTeacher(teacherId)
    }

    await logEvent(user.id, 'pdf_downloaded', 'modules', moduleId, { teacher_id: teacherId || null })

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[logPdfDownload]', err)
    return { success: false, error: 'Failed to log download.' }
  }
}

export async function saveModuleReflection(moduleId: string, reflection: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { error } = await supabase
      .from('learner_progress')
      .update({ notes: reflection })
      .eq('learner_id', user.id)
      .eq('module_id', moduleId)

    if (error) throw error

    revalidatePath(`/learner/modules/${moduleId}`)
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[saveModuleReflection]', err)
    return { success: false, error: 'Failed to save reflection.' }
  }
}

export async function updateModuleCohort(learnerId: string, moduleId: string, cohortLabel: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (caller?.role !== 'admin') return { success: false, error: 'Unauthorized' }

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // check if progress exists
    const { data: existing } = await adminClient
      .from('learner_progress')
      .select('id')
      .eq('learner_id', learnerId)
      .eq('module_id', moduleId)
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
          learner_id: learnerId,
          module_id: moduleId,
          status: 'not_started',
          cohort_label: cohortLabel || null
        })
      if (error) throw error
    }

    revalidatePath(`/admin/users/${learnerId}`)
    revalidatePath('/admin/tracking')
    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[updateModuleCohort]', err)
    return { success: false, error: 'Failed to update cohort' }
  }
}

export async function assignTeacherToModule(learnerId: string, moduleId: string, teacherId: string): Promise<ActionResult> {
  try {
    const { createServerClient } = await import('@/lib/supabase/server');
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (caller?.role !== 'admin') return { success: false, error: 'Unauthorized' }

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // check if progress exists
    const { data: existing } = await adminClient
      .from('learner_progress')
      .select('id')
      .eq('learner_id', learnerId)
      .eq('module_id', moduleId)
      .maybeSingle()

    if (existing) {
      const { error } = await adminClient
        .from('learner_progress')
        .update({ teacher_id: teacherId || null })
        .eq('id', existing.id)
      if (error) throw error
    } else {
      const { error } = await adminClient
        .from('learner_progress')
        .insert({
          learner_id: learnerId,
          module_id: moduleId,
          teacher_id: teacherId || null,
          status: 'not_started',
          started_at: new Date().toISOString()
        })
      if (error) throw error
    }

    const { revalidatePath } = await import('next/cache');
    revalidatePath(`/admin/users/${learnerId}`)
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[assignTeacherToModule]', err)
    return { success: false, error: 'Failed to update teacher' }
  }
}
