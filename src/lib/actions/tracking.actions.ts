'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types/app.types'

export interface TrackingEntry {
  learnerId: string
  learnerName: string
  learnerEmail: string
  teacherName: string
  latestModuleTitle: string | null
  latestModuleId: string | null
  daysSinceActivity: number
  status: 'not_started' | 'in_progress' | 'completed' | 'overdue'
  reminderDays: number | null
  cohortLabel: string | null
}

export async function getTrackingData(): Promise<ActionResult<TrackingEntry[]>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller || caller.role !== 'admin') {
      return { success: false, error: 'Unauthorized' }
    }

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // Get learners and their active teachers
    const { data: learners, error: learnersError } = await adminClient
      .from('users')
      .select(`
        id, 
        email, 
        full_name,
        teacher_assignments!teacher_assignments_learner_id_fkey(
          is_active,
          teacher:users!teacher_assignments_teacher_id_fkey(full_name)
        )
      `)
      .eq('is_active', true)
      .is('deleted_at', null)

    if (learnersError) throw learnersError

    // Get progress and modules
    const { data: progressList, error: progressError } = await adminClient
      .from('learner_progress')
      .select(`
        learner_id,
        status,
        started_at,
        completed_at,
        updated_at,
        cohort_label,
        teacher_id,
        teacher:users!learner_progress_teacher_id_fkey(full_name),
        modules(id, title, reminder_days)
      `)
      .order('updated_at', { ascending: false })

    if (progressError) throw progressError

    const entries: TrackingEntry[] = []
    const now = new Date()

    for (const learner of learners) {
      const learnerModules = progressList.filter(p => p.learner_id === learner.id)
      // An open module is the actionable tracking state. Fall back to the most
      // recently changed record only when there is no module in progress.
      const learnerProgress =
        learnerModules.find(p => p.status === 'in_progress') ?? learnerModules[0]
      
      const activeAssignment = (learner.teacher_assignments as any[])?.find(a => a.is_active)
      let teacherName = activeAssignment?.teacher?.full_name

      if (!teacherName && learnerProgress?.teacher?.full_name) {
        teacherName = learnerProgress.teacher.full_name
      }
      
      teacherName = teacherName || 'Unassigned'

      let daysSinceActivity = 0
      let computedStatus: TrackingEntry['status'] = 'not_started'
      let latestModuleTitle = null
      let latestModuleId = null
      let reminderDays = null
      let cohortLabel = null

      if (learnerProgress) {
        cohortLabel = learnerProgress.cohort_label
        const statusTimestamp =
          learnerProgress.status === 'completed'
            ? learnerProgress.completed_at
            : learnerProgress.started_at
        const lastMeaningfulChange = new Date(statusTimestamp ?? learnerProgress.updated_at)
        daysSinceActivity = Math.max(
          0,
          Math.floor((now.getTime() - lastMeaningfulChange.getTime()) / (1000 * 60 * 60 * 24))
        )
        computedStatus = learnerProgress.status as 'in_progress' | 'completed' | 'not_started'
        
        // @ts-ignore
        const module = learnerProgress.modules
        if (module) {
          latestModuleTitle = module.title
          latestModuleId = module.id
          reminderDays = module.reminder_days
        }

        // Check if overdue
        if (computedStatus === 'in_progress' && reminderDays !== null && daysSinceActivity >= reminderDays) {
          computedStatus = 'overdue'
        }
      }

      entries.push({
        learnerId: learner.id,
        learnerName: learner.full_name || 'Unknown Learner',
        learnerEmail: learner.email,
        teacherName,
        latestModuleTitle,
        latestModuleId,
        daysSinceActivity,
        status: computedStatus,
        reminderDays,
        cohortLabel
      })
    }

    // Sort by daysSinceActivity (descending - those waiting longest first)
    entries.sort((a, b) => b.daysSinceActivity - a.daysSinceActivity)

    return { success: true, data: entries }
  } catch (err) {
    console.error('[getTrackingData]', err)
    return { success: false, error: 'Failed to retrieve tracking data.' }
  }
}
