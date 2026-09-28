'use server'

import { requireAdmin } from '@/lib/auth/authorization'
import { loadReportData } from '@/lib/reporting/data'
import {
  filterSessions, inRange, modulePerformance, sessionParticipation, sessionsInMonth, uniqueCompletions, yearRange, zonedParts,
  type ModulePerformance, type SessionParticipation,
} from '@/lib/reporting/metrics'
import type { ParsedReportFilters } from '@/lib/reporting/filters'
import { APP_TIME_ZONE } from '@/lib/datetime'
import type { ActionResult } from '@/lib/types/app.types'

export type TrackingReport = {
  scope: 'organization' | 'own'
  sessionsThisMonth: { year: number; month: number; count: number }
  annualCompletions: { year: number; count: number }
  sessions: (SessionParticipation & { teacherNames: string[] })[]
  modules: ModulePerformance[]
  options: {
    tracks: { id: string; title: string }[]
    modules: { id: string; title: string; module_code: string | null; parent_id: string }[]
    teachers: { id: string; name: string }[]
  }
}

// Session-based tracking. Admins with view_session_tracking (and Super Admins)
// see the organization; other Admins see only sessions they host or teach.
export async function getTrackingReport(filters: ParsedReportFilters, now = new Date()): Promise<ActionResult<TrackingReport>> {
  try {
    const { supabase, user } = await requireAdmin()
    const { data: organizationWide, error } = await supabase.rpc('has_admin_permission', { requested_permission: 'view_session_tracking' })
    if (error) throw error
    const data = await loadReportData(organizationWide ? { kind: 'organization' } : { kind: 'own', supabase, userId: user.id })

    const filtered = filterSessions(data.sessions, data.modules, filters)
    const reportModules = data.modules.filter(module =>
      module.parent_id === null
        ? !filters.trackId || module.id === filters.trackId
        : (!filters.trackId || module.parent_id === filters.trackId) && (!filters.moduleId || module.id === filters.moduleId))
    // Module performance respects the period and Track/Module/teacher filters.
    const periodAttendances = data.attendances.filter(row => filtered.some(session => session.id === row.session_id))
    // With a teacher/status filter, only completions granted by the matching sessions count;
    // otherwise every completion recorded in the period (QR or manual) counts once.
    const moduleOfSession = new Map(filtered.map(session => [session.id, session.module_id]))
    const periodCompletions = filters.teacherId || filters.status
      ? periodAttendances.filter(row => row.completion_granted_at).map(row => ({
        learner_id: row.learner_id, module_id: moduleOfSession.get(row.session_id)!, completed_at: row.completion_granted_at,
      }))
      : data.completions.filter(row => inRange(row.completed_at, filters.from, filters.to))

    const month = filters.month ?? zonedParts(now, APP_TIME_ZONE).month
    const monthSessions = filterSessions(data.sessions, data.modules, { ...filters, from: undefined, to: undefined })
    const { from, to } = yearRange(filters.year, APP_TIME_ZONE)
    const yearModules = reportModules

    return {
      success: true,
      data: {
        scope: organizationWide ? 'organization' : 'own',
        sessionsThisMonth: { year: filters.year, month, count: sessionsInMonth(monthSessions, filters.year, month, APP_TIME_ZONE) },
        annualCompletions: { year: filters.year, count: uniqueCompletions(data.completions, yearModules, from, to) },
        sessions: sessionParticipation(filtered, data.modules, data.attendances).map(session => ({
          ...session, teacherNames: session.teacher_ids.map(id => data.names.get(id) ?? 'Admin'),
        })),
        modules: modulePerformance(reportModules, filtered, periodAttendances, periodCompletions, now),
        options: {
          tracks: data.modules.filter(module => module.parent_id === null).map(module => ({ id: module.id, title: module.title })),
          modules: data.modules.filter(module => module.parent_id !== null).map(module => ({
            id: module.id, title: module.title, module_code: module.module_code ?? null, parent_id: module.parent_id!,
          })),
          teachers: Array.from(data.names, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
        },
      },
    }
  } catch (err) {
    console.error('[getTrackingReport]', err)
    return { success: false, error: 'Failed to load tracking data.' }
  }
}
