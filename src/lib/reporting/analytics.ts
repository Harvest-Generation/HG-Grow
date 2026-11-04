import {
  inRange, isHeld, monthRange, yearRange, zonedMidnight, zonedParts,
  type ReportAttendance, type ReportCompletion, type ReportModule, type ReportSession,
} from './metrics'

export type AnalyticsPeriod = 'year' | 'month' | '7d'
export type AnalyticsSelection = { period: AnalyticsPeriod; year: number; month: number }

export type AnalyticsWindow = {
  label: string
  previousLabel: string
  from: string
  to: string
  previousFrom: string
  previousTo: string
}

export type AnalyticsTotals = {
  sessions: number
  checkins: number
  modules: number
  lessons: number
}

export type AnalyticsTrendPoint = AnalyticsTotals & { label: string }

export type ModuleTeachingRow = {
  key: string
  track: string
  module: string
  lessons: number
  sessions: number
  checkins: number
  completions: number
  teachers: string[]
}

type Member = { id: string; created_at: string }
type Group = { key: string; track: string; title: string; lessonIds: string[] }
type GroupCompletion = { key: string; learnerId: string; completedAt: string }

const dateLabel = (value: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone }).format(new Date(value))

/** Selected calendar year/month or rolling seven days; current periods compare equal elapsed time. */
export function analyticsWindow(selection: AnalyticsSelection, now: Date, timeZone: string): AnalyticsWindow {
  const { period, year, month } = selection
  const currentDate = zonedParts(now, timeZone)
  if (period === '7d') {
    const previousTo = new Date(now.getTime() - 7 * 86_400_000)
    const from = previousTo.toISOString()
    const previousFrom = new Date(now.getTime() - 14 * 86_400_000).toISOString()
    return {
      label: `${dateLabel(from, timeZone)} – ${dateLabel(now.toISOString(), timeZone)}`,
      previousLabel: 'Previous 7 days', from, to: now.toISOString(),
      previousFrom, previousTo: previousTo.toISOString(),
    }
  }

  const current = period === 'year' ? yearRange(year, timeZone) : monthRange(year, month, timeZone)
  const previous = period === 'year' ? yearRange(year - 1, timeZone)
    : monthRange(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1, timeZone)
  const isCurrent = year === currentDate.year && (period === 'year' || month === currentDate.month)
  const currentTo = isCurrent ? now.toISOString() : current.to
  const elapsed = Date.parse(currentTo) - Date.parse(current.from)
  const previousTo = isCurrent
    ? new Date(Math.min(Date.parse(previous.to), Date.parse(previous.from) + elapsed)).toISOString()
    : previous.to
  const monthName = (value: number) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2020, value - 1, 1)))
  return {
    label: period === 'year' ? String(year) : `${monthName(month)} ${year}`,
    previousLabel: period === 'year' ? `${year - 1}${isCurrent ? ', same time elapsed' : ''}`
      : `${monthName(month === 1 ? 12 : month - 1)} ${month === 1 ? year - 1 : year}${isCurrent ? ', same time elapsed' : ''}`,
    from: current.from, to: currentTo, previousFrom: previous.from, previousTo,
  }
}

/** Named Modules, plus one "Track lessons" group for lessons outside a named Module. */
export function completionGroups(modules: ReportModule[]): Group[] {
  const tracks = new Map(modules.filter(row => row.parent_id === null).map(row => [row.id, row.title]))
  const groups = new Map<string, Group>()
  for (const lesson of modules) {
    if (!lesson.parent_id || !lesson.is_published) continue
    const groupName = lesson.module_group?.trim() || null
    const title = groupName ?? 'Track lessons'
    const key = `${lesson.parent_id}:${groupName === null ? 'direct' : `named:${groupName}`}`
    const group = groups.get(key) ?? { key, track: tracks.get(lesson.parent_id) ?? 'Unknown Track', title, lessonIds: [] }
    group.lessonIds.push(lesson.id)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.track.localeCompare(b.track) || a.title.localeCompare(b.title))
}

/** A Module completion occurs when its final lesson is completed. */
export function groupCompletionEvents(groups: Group[], completions: ReportCompletion[]): GroupCompletion[] {
  const byLearner = new Map<string, Map<string, string>>()
  for (const row of completions) {
    if (!row.completed_at) continue
    const lessons = byLearner.get(row.learner_id) ?? new Map<string, string>()
    lessons.set(row.module_id, row.completed_at)
    byLearner.set(row.learner_id, lessons)
  }
  const events: GroupCompletion[] = []
  for (const group of groups) {
    for (const [learnerId, lessons] of byLearner) {
      const completed = group.lessonIds.map(id => lessons.get(id))
      if (completed.every((at): at is string => Boolean(at))) {
        events.push({ key: group.key, learnerId, completedAt: completed.reduce((latest, at) =>
          Date.parse(at) > Date.parse(latest) ? at : latest) })
      }
    }
  }
  return events
}

export function buildPeriodAnalytics({
  selection, now, timeZone, members, modules, sessions, attendances, completions, names,
}: {
  selection: AnalyticsSelection; now: Date; timeZone: string; members: Member[]
  modules: ReportModule[]; sessions: ReportSession[]; attendances: ReportAttendance[]
  completions: ReportCompletion[]; names: Map<string, string>
}) {
  const window = analyticsWindow(selection, now, timeZone)
  const groups = completionGroups(modules)
  const groupEvents = groupCompletionEvents(groups, completions)
  const lessonIds = new Set(groups.flatMap(group => group.lessonIds))

  function totals(from: string, to: string): AnalyticsTotals {
    const held = sessions.filter(row => isHeld(row, now) && inRange(row.starts_at, from, to))
    const heldIds = new Set(held.map(row => row.id))
    return {
      sessions: held.length,
      checkins: attendances.filter(row => heldIds.has(row.session_id)).length,
      modules: groupEvents.filter(row => inRange(row.completedAt, from, to)).length,
      lessons: new Set(completions.filter(row => lessonIds.has(row.module_id) && inRange(row.completed_at, from, to))
        .map(row => `${row.learner_id}:${row.module_id}`)).size,
    }
  }

  const trend: AnalyticsTrendPoint[] = []
  function addTrendPoint(label: string, from: string, to: string) {
    if (Date.parse(from) < Date.parse(window.to)) {
      trend.push({ label, ...totals(from, Date.parse(to) < Date.parse(window.to) ? to : window.to) })
    }
  }
  if (selection.period === 'year') {
    for (let month = 1; month <= 12; month++) {
      const range = monthRange(selection.year, month, timeZone)
      const label = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
        .format(new Date(Date.UTC(selection.year, month - 1, 1)))
      addTrendPoint(label, range.from, range.to)
    }
  } else if (selection.period === 'month') {
    const days = new Date(Date.UTC(selection.year, selection.month, 0)).getUTCDate()
    for (let day = 1; day <= days; day++) {
      addTrendPoint(String(day), zonedMidnight(selection.year, selection.month, day, timeZone),
        zonedMidnight(selection.year, selection.month, day + 1, timeZone))
    }
  } else {
    for (let day = 0; day < 7; day++) {
      const from = new Date(Date.parse(window.from) + day * 86_400_000)
      const to = new Date(from.getTime() + 86_400_000)
      addTrendPoint(dateLabel(new Date(to.getTime() - 1).toISOString(), timeZone), from.toISOString(), to.toISOString())
    }
  }

  const availableYears = [...new Set([
    zonedParts(now, timeZone).year,
    ...members.map(row => zonedParts(new Date(row.created_at), timeZone).year),
    ...sessions.map(row => zonedParts(new Date(row.starts_at), timeZone).year),
    ...completions.filter(row => row.completed_at).map(row => zonedParts(new Date(row.completed_at!), timeZone).year),
  ])].sort((a, b) => b - a)

  const signedUp = members.filter(row => inRange(row.created_at, window.from, window.to))
  const signupIds = new Set(signedUp.map(row => row.id))
  const lessonLearners = new Set(completions.filter(row => signupIds.has(row.learner_id)
    && lessonIds.has(row.module_id) && row.completed_at && Date.parse(row.completed_at) < Date.parse(window.to))
    .map(row => row.learner_id)).size
  const moduleLearners = new Set(groupEvents.filter(row => signupIds.has(row.learnerId)
    && Date.parse(row.completedAt) < Date.parse(window.to)).map(row => row.learnerId)).size

  const moduleRows: ModuleTeachingRow[] = groups.map(group => {
    const groupLessonIds = new Set(group.lessonIds)
    const held = sessions.filter(row => groupLessonIds.has(row.module_id) && isHeld(row, now)
      && inRange(row.starts_at, window.from, window.to))
    const heldIds = new Set(held.map(row => row.id))
    const teacherIds = new Set(held.flatMap(row => row.teacher_ids))
    return {
      key: group.key, track: group.track, module: group.title, lessons: group.lessonIds.length,
      sessions: held.length,
      checkins: attendances.filter(row => heldIds.has(row.session_id)).length,
      completions: groupEvents.filter(row => row.key === group.key
        && inRange(row.completedAt, window.from, window.to)).length,
      teachers: [...teacherIds].map(id => names.get(id) ?? 'Unknown teacher').sort(),
    }
  }).sort((a, b) => b.sessions - a.sessions || a.track.localeCompare(b.track) || a.module.localeCompare(b.module))

  return {
    window, current: totals(window.from, window.to), previous: totals(window.previousFrom, window.previousTo),
    signup: { signedUp: signedUp.length, lessonLearners, moduleLearners }, moduleRows, trend, availableYears,
  }
}
