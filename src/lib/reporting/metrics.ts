// Session-based reporting. Pure functions over rows already scoped by the
// caller's authorization. Rules:
//  - Tracks (parent_id IS NULL) are never counted as completed Modules.
//  - A completion is one learner + one Module (learner_progress is unique on
//    that pair); repeated attendance never inflates completion totals.
//  - A session is "held" when it is not cancelled and has started.
//  - No percentages are invented where the denominator is not well defined.
import { isModule, type CurriculumRow } from '@/lib/curriculum/hierarchy'

export type ReportModule = CurriculumRow & { is_published?: boolean; module_group?: string | null }
export type ReportSession = {
  id: string
  module_id: string
  title: string
  starts_at: string
  ends_at: string
  status: string
  teacher_ids: string[]
}
export type ReportAttendance = { session_id: string; learner_id: string; completion_granted_at: string | null }
export type ReportCompletion = { learner_id: string; module_id: string; completed_at: string | null }

export type ReportFilters = {
  from?: string
  to?: string
  trackId?: string
  moduleId?: string
  teacherId?: string
  status?: string
}

export function moduleIndex(modules: ReportModule[]) {
  const byId = new Map(modules.map(module => [module.id, module]))
  const trackOf = (moduleId: string) => {
    const module = byId.get(moduleId)
    return module?.parent_id ? byId.get(module.parent_id) ?? null : null
  }
  return { byId, trackOf, leafIds: new Set(modules.filter(isModule).map(module => module.id)) }
}

/**
 * [from, to) by instant. Never compare timestamp strings: the API returns
 * "…+00:00" while boundaries are "…Z", and "+" sorts before "." (a row exactly
 * on the end boundary would wrongly count as inside).
 */
export function inRange(timestamp: string | null, from?: string, to?: string) {
  if (!timestamp) return false
  const at = Date.parse(timestamp)
  return (!from || at >= Date.parse(from)) && (!to || at < Date.parse(to))
}

export function filterSessions(sessions: ReportSession[], modules: ReportModule[], filters: ReportFilters) {
  const { byId } = moduleIndex(modules)
  return sessions.filter(session =>
    inRange(session.starts_at, filters.from, filters.to)
    && (!filters.moduleId || session.module_id === filters.moduleId)
    && (!filters.trackId || byId.get(session.module_id)?.parent_id === filters.trackId)
    && (!filters.teacherId || session.teacher_ids.includes(filters.teacherId))
    && (!filters.status || session.status === filters.status))
}

export const isHeld = (session: ReportSession, now = new Date()) =>
  session.status !== 'cancelled' && new Date(session.starts_at) <= now

/** Offset (ms) of `timeZone` from UTC at instant `at`. */
function zoneOffset(at: number, timeZone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(at)).map(part => [part.type, part.value]))
  const local = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second))
  return local - Math.floor(at / 1000) * 1000
}

/** UTC instant of local midnight on year-month-day in `timeZone` (DST-safe). */
export function zonedMidnight(year: number, month: number, day: number, timeZone = 'UTC') {
  const guess = Date.UTC(year, month - 1, day)
  let instant = guess - zoneOffset(guess, timeZone)
  instant = guess - zoneOffset(instant, timeZone)
  return new Date(instant).toISOString()
}

/** Local calendar parts of an instant in `timeZone`. */
export function zonedParts(date: Date, timeZone = 'UTC') {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric' })
    .formatToParts(date).map(part => [part.type, part.value]))
  return { year: Number(parts.year), month: Number(parts.month) }
}

/** Month boundaries as local midnights in `timeZone`: [start, next month start). */
export function monthRange(year: number, month: number, timeZone = 'UTC') {
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }
  return { from: zonedMidnight(year, month, 1, timeZone), to: zonedMidnight(next.year, next.month, 1, timeZone) }
}
export function yearRange(year: number, timeZone = 'UTC') {
  return { from: zonedMidnight(year, 1, 1, timeZone), to: zonedMidnight(year + 1, 1, 1, timeZone) }
}

/** Non-cancelled sessions whose start falls in the month. */
export function sessionsInMonth(sessions: ReportSession[], year: number, month: number, timeZone = 'UTC') {
  const { from, to } = monthRange(year, month, timeZone)
  return sessions.filter(session => session.status !== 'cancelled' && inRange(session.starts_at, from, to)).length
}

export type SessionParticipation = ReportSession & {
  trackTitle: string | null
  moduleTitle: string
  moduleCode: string | null
  attendees: number
  completionsGranted: number
}

export function sessionParticipation(sessions: ReportSession[], modules: ReportModule[], attendances: ReportAttendance[]): SessionParticipation[] {
  const { byId, trackOf } = moduleIndex(modules)
  return sessions.map(session => {
    const rows = attendances.filter(attendance => attendance.session_id === session.id)
    return {
      ...session,
      trackTitle: trackOf(session.module_id)?.title ?? null,
      moduleTitle: byId.get(session.module_id)?.title ?? 'Unknown module',
      moduleCode: byId.get(session.module_id)?.module_code ?? null,
      attendees: new Set(rows.map(row => row.learner_id)).size,
      completionsGranted: rows.filter(row => row.completion_granted_at).length,
    }
  }).sort((a, b) => b.starts_at.localeCompare(a.starts_at))
}

/** Unique learner + Module completions whose completion time falls in [from, to). */
export function uniqueCompletions(completions: ReportCompletion[], modules: ReportModule[], from?: string, to?: string) {
  const { leafIds } = moduleIndex(modules)
  const keys = new Set<string>()
  for (const completion of completions) {
    if (leafIds.has(completion.module_id) && inRange(completion.completed_at, from, to)) {
      keys.add(`${completion.learner_id}:${completion.module_id}`)
    }
  }
  return keys.size
}

export type ModulePerformance = {
  moduleId: string
  moduleTitle: string
  moduleCode: string | null
  trackTitle: string | null
  sessionsHeld: number
  uniqueAttendees: number
  uniqueCompleted: number
  latestSession: string | null
}

export function modulePerformance(modules: ReportModule[], sessions: ReportSession[], attendances: ReportAttendance[],
  completions: ReportCompletion[], now = new Date()): ModulePerformance[] {
  const { trackOf } = moduleIndex(modules)
  const sessionModule = new Map(sessions.map(session => [session.id, session.module_id]))
  return modules.filter(isModule).map(module => {
    const moduleSessions = sessions.filter(session => session.module_id === module.id && isHeld(session, now))
    const attendees = new Set(attendances.filter(row => sessionModule.get(row.session_id) === module.id).map(row => row.learner_id))
    const completed = new Set(completions.filter(row => row.module_id === module.id).map(row => row.learner_id))
    return {
      moduleId: module.id, moduleTitle: module.title, moduleCode: module.module_code ?? null,
      trackTitle: trackOf(module.id)?.title ?? null,
      sessionsHeld: moduleSessions.length,
      uniqueAttendees: attendees.size,
      uniqueCompleted: completed.size,
      latestSession: moduleSessions.map(session => session.starts_at).sort().at(-1) ?? null,
    }
  })
}

export type TrackCompletion = { trackId: string; trackTitle: string; modules: number; completions: number; learnersCompleted: number }

export function completionByTrack(modules: ReportModule[], completions: ReportCompletion[]): TrackCompletion[] {
  const { trackOf, leafIds } = moduleIndex(modules)
  return modules.filter(module => module.parent_id === null).map(track => {
    const trackCompletions = completions.filter(row => leafIds.has(row.module_id) && trackOf(row.module_id)?.id === track.id)
    return {
      trackId: track.id, trackTitle: track.title,
      modules: modules.filter(module => module.parent_id === track.id).length,
      completions: new Set(trackCompletions.map(row => `${row.learner_id}:${row.module_id}`)).size,
      learnersCompleted: new Set(trackCompletions.map(row => row.learner_id)).size,
    }
  })
}

export type TeachingActivity = { adminId: string; sessionsTaught: number; uniqueLearners: number; modulesTaught: number }

/** Factual teaching history from session_teachers; unrelated to current grants. */
export function teachingActivity(sessions: ReportSession[], attendances: ReportAttendance[], now = new Date()): TeachingActivity[] {
  const byAdmin = new Map<string, { sessions: Set<string>; modules: Set<string>; learners: Set<string> }>()
  for (const session of sessions.filter(row => isHeld(row, now))) {
    for (const adminId of session.teacher_ids) {
      const entry = byAdmin.get(adminId) ?? { sessions: new Set(), modules: new Set(), learners: new Set() }
      entry.sessions.add(session.id)
      entry.modules.add(session.module_id)
      for (const row of attendances) if (row.session_id === session.id) entry.learners.add(row.learner_id)
      byAdmin.set(adminId, entry)
    }
  }
  return Array.from(byAdmin, ([adminId, entry]) => ({
    adminId, sessionsTaught: entry.sessions.size, uniqueLearners: entry.learners.size, modulesTaught: entry.modules.size,
  })).sort((a, b) => b.sessionsTaught - a.sessionsTaught)
}

export type MonthlyPoint = { month: string; label: string; sessions: number; attendances: number }

/** Last `count` calendar months (in `timeZone`) ending with the month containing `now`. */
export function monthlyTrend(sessions: ReportSession[], attendances: ReportAttendance[], count = 12, now = new Date(), timeZone = 'UTC'): MonthlyPoint[] {
  const current = zonedParts(now, timeZone)
  return Array.from({ length: count }, (_, index) => {
    const offset = current.month - 1 - (count - 1 - index)
    const year = current.year + Math.floor(offset / 12)
    const month = ((offset % 12) + 12) % 12 + 1
    const { from, to } = monthRange(year, month, timeZone)
    const monthSessions = sessions.filter(session => session.status !== 'cancelled' && inRange(session.starts_at, from, to))
    const ids = new Set(monthSessions.map(session => session.id))
    return {
      month: `${year}-${String(month).padStart(2, '0')}`,
      label: new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      sessions: monthSessions.length,
      attendances: attendances.filter(row => ids.has(row.session_id)).length,
    }
  })
}
