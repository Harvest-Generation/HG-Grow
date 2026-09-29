import Link from 'next/link'
import { ArrowRight, CheckCircle, GraduationCap } from 'lucide-react'
import { getLearnerDashboardData, getMyAttendance } from '@/lib/actions/learner.actions'
import { APP_TIME_ZONE, formatInAppZone } from '@/lib/datetime'
import { buildYearReview, currentYear, type ReviewModule } from '@/lib/learner/year-review'

export const dynamic = 'force-dynamic'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

function hours(minutes: number) {
  const value = Math.round((minutes / 60) * 10) / 10
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function ModuleLine({ module, label }: { module: ReviewModule; label: string }) {
  return (
    <Link href={`/learner/modules/${module.id}`} className="block rounded-xl p-3 -mx-3 hover:bg-slate-50">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-0.5 font-semibold text-slate-900">
        {module.module_code && <span className="mr-1.5 font-mono text-xs text-slate-500">{module.module_code}</span>}{module.title}
      </p>
      <p className="text-sm text-slate-500">
        {module.completed_at && formatInAppZone(module.completed_at, 'd MMM yyyy')}
        {module.teachers.length > 0 && ` · with ${module.teachers.join(', ')}`}
      </p>
    </Link>
  )
}

export default async function LearnerProgressPage() {
  const [result, attendance] = await Promise.all([getLearnerDashboardData(), getMyAttendance()])

  if (!result.success) {
    return (
      <div className="p-12 text-center border border-dashed border-slate-200 rounded-2xl bg-white">
        <p className="text-slate-500 text-sm">Your Study Wrapped is unavailable right now: {result.error}</p>
      </div>
    )
  }

  const { completedModules, totalModules, journey, tracks, completed } = result.data
  const now = new Date()
  const { year } = currentYear(now, APP_TIME_ZONE)
  const review = buildYearReview({
    year,
    now,
    timeZone: APP_TIME_ZONE,
    completed: completed.map(module => ({
      id: module.id, title: module.title, module_code: module.module_code, trackTitle: module.trackTitle,
      estimated_minutes: module.estimated_minutes, completed_at: module.completed_at, teachers: module.provenance?.teachers ?? [],
    })),
    attendances: attendance.success ? attendance.data : [],
    tracks: journey,
  })
  const next = tracks.flatMap(track => track.modules.map(module => ({ ...module, trackTitle: track.title })))
    .find(module => module.status !== 'completed' && module.notesAccess === 'locked')
  const busiest = Math.max(1, ...review.months.map(entry => Math.max(entry.modules, entry.classes)))
  const hasYear = review.modulesCompleted > 0 || review.classesAttended > 0
  const thisYear = new Set(review.completedIds)
  const completedThisYear = completed.filter(module => thisYear.has(module.id)) // already newest first

  const headline = !hasYear
    ? `Your ${year} story starts at your next class.`
    : review.classesAttended > 0
      ? `You came to ${plural(review.classesAttended, 'class', 'classes')} and completed ${plural(review.modulesCompleted, 'Module')} this year.`
      : `You completed ${plural(review.modulesCompleted, 'Module')} this year.`

  const stats = [
    { label: 'Classes attended', value: String(review.classesAttended), hint: 'Sessions you checked in to' },
    { label: 'Modules completed', value: String(review.modulesCompleted), hint: `${completedModules} of ${totalModules} overall` },
    {
      label: 'Hours of teaching',
      value: review.minutesOfTeaching === null ? '—' : hours(review.minutesOfTeaching),
      hint: 'Published length of Modules completed',
    },
    {
      label: 'Longest streak',
      value: String(review.longestStreak),
      hint: review.longestStreak === 1 ? 'Month with a class' : 'Months in a row with a class',
    },
  ]

  return (
    <div className="space-y-10 max-w-5xl mx-auto pb-20">
      <header className="border-b pb-8">
        <p className="text-sm font-semibold text-blue-600">Study Wrapped · {year}</p>
        <h1 className="mt-2 max-w-3xl text-3xl md:text-5xl font-extrabold tracking-tight text-slate-900 text-balance">{headline}</h1>
        <p className="mt-3 max-w-2xl text-slate-500 md:text-lg">
          {hasYear
            ? `You were in class in ${plural(review.activeMonths, 'month')} of ${review.lastMonth === 12 ? 'the year' : `${plural(review.lastMonth, 'month')} so far`}.`
            : 'Check in at a session and your year will start filling in here.'}
        </p>
      </header>

      <section aria-label={`${year} in numbers`} className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {stats.map(stat => (
          <div key={stat.label} className="rounded-2xl border bg-white p-4 md:p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-600">{stat.label}</p>
            <p className="mt-1 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">{stat.value}</p>
            <p className="mt-1 text-xs text-slate-500">{stat.hint}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="months-heading" className="rounded-2xl border bg-white p-5 md:p-6 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="months-heading" className="text-lg font-bold text-slate-900">Your year, month by month</h2>
          <p className="flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-blue-600" aria-hidden="true" />Classes</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />Modules</span>
          </p>
        </div>
        <ol className="mt-5 grid grid-cols-12 gap-1 sm:gap-2" aria-label="Classes and Modules per month">
          {review.months.map(entry => {
            const future = entry.month > review.lastMonth
            const isCurrent = entry.month === review.lastMonth && review.lastMonth !== 12
            const description = future
              ? `${MONTH_NAMES[entry.month - 1]}: still to come`
              : `${MONTH_NAMES[entry.month - 1]}: ${plural(entry.classes, 'class', 'classes')}, ${plural(entry.modules, 'Module')} completed`
            return (
              <li key={entry.month} className="flex flex-col items-center gap-2" title={description} aria-label={description}>
                <div className={`flex h-24 w-full items-end justify-center gap-0.5 rounded-md px-0.5 sm:gap-1 sm:px-1 ${future ? 'border border-dashed border-slate-200' : 'bg-slate-50'}`}>
                  {entry.classes > 0 && <div className="w-1/2 max-w-3 rounded-t-sm bg-blue-600" style={{ height: `${(entry.classes / busiest) * 100}%` }} />}
                  {entry.modules > 0 && <div className="w-1/2 max-w-3 rounded-t-sm bg-emerald-500" style={{ height: `${(entry.modules / busiest) * 100}%` }} />}
                </div>
                <span className={`text-[11px] sm:text-xs ${future ? 'text-slate-300' : isCurrent ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
                  <span className="sm:hidden">{MONTHS[entry.month - 1][0]}</span>
                  <span className="hidden sm:inline">{MONTHS[entry.month - 1]}</span>
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      <div className={`grid gap-6 ${review.teachers.length ? 'lg:grid-cols-2' : ''}`}>
        {review.teachers.length > 0 && <section aria-labelledby="teachers-heading" className="rounded-2xl border bg-white p-5 md:p-6 shadow-sm">
          <h2 id="teachers-heading" className="text-lg font-bold text-slate-900">Who taught you</h2>
          <ul className="mt-4 divide-y">
              {review.teachers.map(teacher => (
                <li key={teacher.name} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700" aria-hidden="true">
                      {teacher.name[0]?.toUpperCase()}
                    </span>
                    <span className="truncate font-medium text-slate-900">{teacher.name}</span>
                  </span>
                  <span className="shrink-0 text-sm text-slate-500 tabular-nums">{plural(teacher.modules, 'Module')}</span>
                </li>
              ))}
          </ul>
        </section>}

        <section aria-labelledby="milestones-heading" className="rounded-2xl border bg-white p-5 md:p-6 shadow-sm">
          <h2 id="milestones-heading" className="text-lg font-bold text-slate-900">Milestones</h2>
          {!review.first ? (
            <p className="mt-3 text-sm text-slate-500">Your first Module of {year} will be recorded here.</p>
          ) : (
            <div className="mt-2 space-y-1">
              <ModuleLine module={review.first} label={`First Module of ${year}`} />
              {review.latest && review.latest.id !== review.first.id && <ModuleLine module={review.latest} label="Most recent" />}
            </div>
          )}
          {review.tracksFinished.length > 0 && (
            <div className="mt-4 border-t pt-4">
              <p className="text-xs font-semibold text-slate-500">Tracks finished</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {review.tracksFinished.map(title => (
                  <li key={title} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />{title}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="journey-heading" className="rounded-2xl border bg-white p-5 md:p-6 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="journey-heading" className="text-lg font-bold text-slate-900">Where you are</h2>
          <p className="text-sm text-slate-500 tabular-nums">{completedModules} of {totalModules} Modules overall</p>
        </div>
        <ul className="mt-4 space-y-4">
          {journey.map(track => (
            <li key={track.trackId}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-slate-800">{track.title}</span>
                <span className="text-slate-500 tabular-nums">{track.completed} / {track.total}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={track.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${track.title} progress`}>
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${track.percent}%` }} />
              </div>
            </li>
          ))}
          {journey.length === 0 && <li className="text-sm text-slate-500">No Tracks have been published yet.</li>}
        </ul>
        {next && (
          <div className="mt-6 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Next up · {next.trackTitle}</p>
              <p className="font-semibold text-slate-900">
                {next.module_code && <span className="mr-1.5 font-mono text-xs text-slate-500">{next.module_code}</span>}{next.title}
              </p>
            </div>
            <Link href={`/learner/modules/${next.id}`} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800">
              View Module <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="completed-heading" className="space-y-3">
        <h2 id="completed-heading" className="text-lg font-bold text-slate-900">Completed in {year}</h2>
        {completedThisYear.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">Modules you complete this year will be listed here.</p>
        ) : (
          <ul className="divide-y rounded-2xl border bg-white shadow-sm">
            {completedThisYear.map(module => (
              <li key={module.id}>
                <Link href={`/learner/modules/${module.id}`} className="flex items-center gap-4 px-4 py-3.5 md:px-5 hover:bg-slate-50">
                  <CheckCircle className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-900">
                      {module.module_code && <span className="mr-1.5 font-mono text-xs text-slate-500">{module.module_code}</span>}{module.title}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {module.trackTitle}{module.completed_at && ` · ${formatInAppZone(module.completed_at, 'd MMM yyyy')}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-blue-600">Notes</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
