'use server'

import { requirePermission } from '@/lib/auth/authorization'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadReportData } from '@/lib/reporting/data'
import { fetchAllRows } from '@/lib/supabase/paginate'
import {
  completionByTrack, isHeld, modulePerformance, monthlyTrend, teachingActivity, uniqueCompletions, yearRange, zonedParts,
  type ModulePerformance, type MonthlyPoint, type TrackCompletion,
} from '@/lib/reporting/metrics'
import type { Json } from '@/lib/types/database.types'
import { APP_TIME_ZONE } from '@/lib/datetime'
import type { ActionResult, ActivityEvent } from '@/lib/types/app.types'
import { buildPeriodAnalytics, type AnalyticsSelection } from '@/lib/reporting/analytics'

export interface AnalyticsData {
  period: ReturnType<typeof buildPeriodAnalytics>
  activeLearners: number
  totalLearners: number
  totalTracks: number
  totalModules: number
  sessionsHeld: number
  sessionAttendances: number
  uniqueCompletions: number
  completionsThisYear: number
  completionByTrack: TrackCompletion[]
  modulePerformance: ModulePerformance[]
  teachingActivity: { adminName: string; sessionsTaught: number; uniqueLearners: number; modulesTaught: number }[]
  monthly: MonthlyPoint[]
}

const LEARNER_ACTIVITY_EVENTS = new Set<ActivityEvent>([
  'user_login', 'module_opened', 'module_started', 'module_completed', 'pdf_downloaded', 'session_attendance_recorded',
])

// Staff-initiated records (note distribution, manual completion, manual
// attendance, account provisioning) are not learner activity.
function isLearnerOriginated(event: ActivityEvent, metadata: Json | null) {
  if (!LEARNER_ACTIVITY_EVENTS.has(event)) return false
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') return true
  return !('distributed_by' in metadata) && !('recorded_by' in metadata)
    && metadata.action !== 'admin_created' && metadata.learner_initiated !== false
}

export async function getAdminAnalytics(now = new Date(), selection?: AnalyticsSelection): Promise<ActionResult<AnalyticsData>> {
  try {
    await requirePermission('view_analytics')
    const data = await loadReportData({ kind: 'organization' })
    // Service client after authorization so organization metrics aren't truncated by RLS.
    const admin = createAdminClient()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString()
    const [learners, activity] = await Promise.all([
      fetchAllRows((from, to) => admin.from('users').select('id, created_at, is_active').eq('role', 'user')
        .is('deleted_at', null).order('id').range(from, to)),
      fetchAllRows((from, to) => admin.from('activity_logs').select('user_id, event, metadata')
        .gte('created_at', sevenDaysAgo).order('id').range(from, to)),
    ])

    const learnerIds = new Set(learners.filter(row => row.is_active).map(row => row.id))
    const activeLearners = new Set(activity
      .filter(row => learnerIds.has(row.user_id) && isLearnerOriginated(row.event, row.metadata))
      .map(row => row.user_id)).size

    const publishedModules = data.modules.filter(module => module.parent_id === null || module.is_published)
    const heldSessions = data.sessions.filter(session => isHeld(session, now))
    const heldIds = new Set(heldSessions.map(session => session.id))
    const { from, to } = yearRange(zonedParts(now, APP_TIME_ZONE).year, APP_TIME_ZONE)

    return {
      success: true,
      data: {
        period: buildPeriodAnalytics({
          selection: selection ?? { period: 'year', ...zonedParts(now, APP_TIME_ZONE) },
          now, timeZone: APP_TIME_ZONE, members: learners,
          modules: data.modules, sessions: data.sessions, attendances: data.attendances,
          completions: data.completions, names: data.names,
        }),
        activeLearners,
        totalLearners: learnerIds.size,
        totalTracks: data.modules.filter(module => module.parent_id === null).length,
        totalModules: publishedModules.filter(module => module.parent_id !== null).length,
        sessionsHeld: heldSessions.length,
        sessionAttendances: data.attendances.filter(row => heldIds.has(row.session_id)).length,
        uniqueCompletions: uniqueCompletions(data.completions, data.modules),
        completionsThisYear: uniqueCompletions(data.completions, data.modules, from, to),
        completionByTrack: completionByTrack(data.modules, data.completions),
        modulePerformance: modulePerformance(publishedModules, data.sessions, data.attendances, data.completions, now),
        teachingActivity: teachingActivity(data.sessions, data.attendances, now).map(row => ({
          adminName: data.names.get(row.adminId) ?? 'Admin',
          sessionsTaught: row.sessionsTaught, uniqueLearners: row.uniqueLearners, modulesTaught: row.modulesTaught,
        })),
        monthly: monthlyTrend(data.sessions, data.attendances, 12, now, APP_TIME_ZONE),
      },
    }
  } catch (err) {
    console.error('[getAdminAnalytics]', err)
    return { success: false, error: 'Failed to load analytics' }
  }
}
