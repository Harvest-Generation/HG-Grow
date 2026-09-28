// Pure "year in review" figures for the learner's Study Wrapped page.
// Everything is derived from the learner's own completions and attendance
// records; nothing is estimated beyond each Module's published length.

export type ReviewModule = {
  id: string
  title: string
  module_code: string | null
  trackTitle: string | null
  estimated_minutes: number | null
  completed_at: string | null
  teachers: string[]
}

export type ReviewAttendance = { sessionId: string; at: string }

export type ReviewTrack = { trackId: string; title: string; completed: number; total: number; percent: number }

export type YearReview = {
  year: number
  /** Month number (1-12) of "now" when reviewing the current year, else 12. */
  lastMonth: number
  modulesCompleted: number
  /** Ids of Modules completed in the year, oldest first. */
  completedIds: string[]
  classesAttended: number
  /** Sum of published Module lengths completed this year; null when no Module has a length. */
  minutesOfTeaching: number | null
  /** One entry per month: Modules completed and classes attended. */
  months: { month: number; modules: number; classes: number }[]
  activeMonths: number
  /** Longest run of consecutive months with a class or completion. */
  longestStreak: number
  teachers: { name: string; modules: number }[]
  first: ReviewModule | null
  latest: ReviewModule | null
  tracksFinished: string[]
}

function yearMonth(value: string, timeZone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: 'numeric' })
    .formatToParts(new Date(value)).map(part => [part.type, part.value]))
  return { year: Number(parts.year), month: Number(parts.month) }
}

export function currentYear(now: Date, timeZone: string) {
  return yearMonth(now.toISOString(), timeZone)
}

export function buildYearReview({ year, now, timeZone, completed, attendances, tracks }: {
  year: number
  now: Date
  timeZone: string
  completed: ReviewModule[]
  attendances: ReviewAttendance[]
  tracks: ReviewTrack[]
}): YearReview {
  const today = yearMonth(now.toISOString(), timeZone)
  const lastMonth = today.year === year ? today.month : 12
  const months = Array.from({ length: 12 }, (_, index) => ({ month: index + 1, modules: 0, classes: 0 }))

  const inYear = completed
    .filter(module => module.completed_at && yearMonth(module.completed_at, timeZone).year === year)
    .sort((a, b) => (a.completed_at ?? '').localeCompare(b.completed_at ?? ''))
  for (const module of inYear) months[yearMonth(module.completed_at!, timeZone).month - 1].modules++

  // A learner can have several attendance rows per session only by data repair; count sessions once.
  const sessions = new Map<string, string>()
  for (const row of attendances) if (!sessions.has(row.sessionId) || row.at < sessions.get(row.sessionId)!) sessions.set(row.sessionId, row.at)
  let classesAttended = 0
  for (const at of sessions.values()) {
    const { year: y, month } = yearMonth(at, timeZone)
    if (y !== year) continue
    classesAttended++
    months[month - 1].classes++
  }

  let longestStreak = 0
  let run = 0
  for (const entry of months) {
    run = entry.modules || entry.classes ? run + 1 : 0
    longestStreak = Math.max(longestStreak, run)
  }

  const lengths = inYear.map(module => module.estimated_minutes).filter((minutes): minutes is number => typeof minutes === 'number' && minutes > 0)
  const teacherCounts = new Map<string, number>()
  for (const module of inYear) for (const name of new Set(module.teachers)) teacherCounts.set(name, (teacherCounts.get(name) ?? 0) + 1)

  return {
    year,
    lastMonth,
    modulesCompleted: inYear.length,
    completedIds: inYear.map(module => module.id),
    classesAttended,
    minutesOfTeaching: lengths.length ? lengths.reduce((sum, minutes) => sum + minutes, 0) : null,
    months,
    activeMonths: months.filter(entry => entry.modules || entry.classes).length,
    longestStreak,
    teachers: [...teacherCounts].map(([name, modules]) => ({ name, modules }))
      .sort((a, b) => b.modules - a.modules || a.name.localeCompare(b.name)),
    first: inYear[0] ?? null,
    latest: inYear[inYear.length - 1] ?? null,
    tracksFinished: tracks.filter(track => track.total > 0 && track.completed === track.total).map(track => track.title),
  }
}
