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

    const { error } = await supabase
      .from('learner_progress')
      .upsert({
        learner_id: learnerId,
        module_id: moduleId,
        status: 'completed',
        completed_at: new Date().toISOString(),
        marked_by: user.id,
      }, { onConflict: 'learner_id,module_id' })

    if (error) throw error

    await logEvent(user.id, 'module_completed', 'modules', moduleId)

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath('/learner/progress')
    revalidatePath(`/teacher/learners/${learnerId}`)
    revalidatePath('/admin')
    
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[markModuleComplete]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function markModuleInProgress(moduleId: string, skipRevalidate = false): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    // Check if already completed
    const { data: existing } = await supabase
      .from('learner_progress')
      .select('status')
      .eq('learner_id', user.id)
      .eq('module_id', moduleId)
      .maybeSingle()

    if (existing?.status === 'completed') {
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
