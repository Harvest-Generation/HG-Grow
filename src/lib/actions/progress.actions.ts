'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'

export async function markModuleInProgress(moduleId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    const userId = session.user.id

    const { data: existing } = await supabase
      .from('learner_progress')
      .select('id, status')
      .eq('learner_id', userId)
      .eq('module_id', moduleId)
      .single()

    if (!existing) {
      const { error } = await supabase
        .from('learner_progress')
        .insert({
          learner_id: userId,
          module_id: moduleId,
          status: 'in_progress',
          started_at: new Date().toISOString(),
        })

      if (error) throw error
      await logEvent(userId, 'module_started', 'modules', moduleId)
    }

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[markModuleInProgress]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function markModuleComplete(learnerId: string, moduleId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', session.user.id)
      .single()

    if (!caller || (caller.role !== 'admin' && caller.role !== 'teacher')) {
      return { success: false, error: 'Unauthorized' }
    }

    const { error } = await supabase
      .from('learner_progress')
      .upsert(
        {
          learner_id: learnerId,
          module_id: moduleId,
          status: 'completed',
          completed_at: new Date().toISOString(),
          marked_by: session.user.id,
        },
        { onConflict: 'learner_id,module_id' }
      )

    if (error) throw error

    await logEvent(session.user.id, 'module_completed', 'learner_progress', moduleId, { learner_id: learnerId })
    revalidatePath('/teacher/learners')
    revalidatePath('/admin')
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[markModuleComplete]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}
