import { BookOpenCheck, CalendarCheck, Download, ShieldAlert, Users } from 'lucide-react'
import { requirePermission } from '@/lib/auth/authorization'
import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import { APP_TIME_ZONE } from '@/lib/datetime'
import { zonedParts } from '@/lib/reporting/metrics'
import { AnalyticsFilters } from '@/components/reporting/AnalyticsFilters'
import { AnalyticsTrendChart } from '@/components/reporting/AnalyticsTrendChart'
import type { AnalyticsPeriod, AnalyticsSelection } from '@/lib/reporting/analytics'

export const dynamic = 'force-dynamic'

const number = (value: number) => new Intl.NumberFormat('en-US').format(value)
const percent = (part: number, whole: number) => whole ? Math.round((part / whole) * 100) : 0

function changeLabel(current: number, previous: number) {
  const difference = current - previous
  if (previous === 0) return difference === 0 ? 'No change' : `+${number(difference)} from zero`
  return `${difference > 0 ? '+' : difference < 0 ? '−' : ''}${Math.round(Math.abs(difference / previous) * 100)}% vs previous`
}

function AnalyticsMetric({ label, value, previous, icon: Icon }: {
  label: string; value: number; previous: number; icon: typeof CalendarCheck
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Icon className="size-4 text-primary" aria-hidden="true" />{label}</div>
      <p className="mt-4 text-4xl font-semibold tracking-tight tabular-nums text-foreground">{number(value)}</p>
      <p className="mt-2 text-sm text-muted-foreground">{changeLabel(value, previous)}</p>
    </div>
  )
}

export default async function AnalyticsPage({ searchParams }: {
  searchParams: Promise<{ period?: string | string[]; year?: string | string[]; month?: string | string[] }>
}) {
  const query = await searchParams
  const rawPeriod = query.period
  const period: AnalyticsPeriod = rawPeriod === 'month' || rawPeriod === '7d' ? rawPeriod : 'year'
  const now = new Date()
  const currentDate = zonedParts(now, APP_TIME_ZONE)
  const requestedYear = typeof query.year === 'string' ? Number(query.year) : NaN
  const year = Number.isInteger(requestedYear) && requestedYear >= 2000 && requestedYear <= currentDate.year
    ? requestedYear : currentDate.year
  const requestedMonth = typeof query.month === 'string' ? Number(query.month) : NaN
  const validMonth = Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12
    ? requestedMonth : currentDate.month
  const selection: AnalyticsSelection = {
    period, year, month: year === currentDate.year ? Math.min(validMonth, currentDate.month) : validMonth,
  }
  const { supabase } = await requirePermission('view_analytics')
  const [result, { data: canExport }] = await Promise.all([
    getAdminAnalytics(now, selection),
    supabase.rpc('has_admin_permission', { requested_permission: 'export_analytics' }),
  ])
  if (!result.success) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border bg-card px-6 py-12 text-center">
        <ShieldAlert className="mb-4 size-10 text-destructive" aria-hidden="true" />
        <h1 className="mb-2 text-xl font-semibold text-foreground">Analytics unavailable</h1>
        <p className="text-sm text-muted-foreground">{result.error}</p>
      </div>
    )
  }
  const { window, current, previous, signup, moduleRows, trend, availableYears } = result.data.period
  const comparison = [
    { label: 'Sessions Held', current: current.sessions, previous: previous.sessions },
    { label: 'Check-ins', current: current.checkins, previous: previous.checkins },
    { label: 'Modules Completed', current: current.modules, previous: previous.modules },
    { label: 'Lessons Completed', current: current.lessons, previous: previous.lessons },
  ]

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col justify-between gap-5 border-b border-border pb-6 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Platform Analytics</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">See attendance, lesson progress and completed Modules for {window.label}.</p>
        </div>
        {canExport && <a href="/api/reports/completions?format=csv" className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"><Download className="size-4" aria-hidden="true" />Export all completions</a>}
      </header>

      <AnalyticsFilters selection={selection} availableYears={availableYears}
        currentYear={currentDate.year} currentMonth={currentDate.month} />

      <section aria-label="Key figures" className="grid gap-4 md:grid-cols-3">
        <AnalyticsMetric label="Sessions Held" value={current.sessions} previous={previous.sessions} icon={CalendarCheck} />
        <AnalyticsMetric label="Check-ins" value={current.checkins} previous={previous.checkins} icon={Users} />
        <AnalyticsMetric label="Modules Completed" value={current.modules} previous={previous.modules} icon={BookOpenCheck} />
      </section>

      <AnalyticsTrendChart points={trend} period={period} label={window.label} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground">From signup to completion</h2>
          <p className="mt-1 text-sm text-muted-foreground">Of members who signed up in {window.label}, how many completed a lesson or a full Module?</p>
          <div className="mt-6 space-y-5">
            {[
              { label: 'Signed up', value: signup.signedUp, rate: signup.signedUp ? 100 : 0 },
              { label: 'Completed a lesson', value: signup.lessonLearners, rate: percent(signup.lessonLearners, signup.signedUp) },
              { label: 'Completed a Module', value: signup.moduleLearners, rate: percent(signup.moduleLearners, signup.signedUp) },
            ].map(row => (
              <div key={row.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground">{row.label}</span>
                  <span className="tabular-nums text-muted-foreground">{number(row.value)} <span className="ml-2 font-semibold text-foreground">{signup.signedUp ? `${row.rate}%` : '—'}</span></span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${row.rate}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">A Module is complete after all its lessons are complete. Direct lessons in a Track count together as one group. Rates use members signed up in this period, so they stay between 0% and 100%.</p>
        </section>

        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border px-5 py-5 sm:px-6">
            <h2 className="text-lg font-semibold text-foreground">Compared with the last period</h2>
            <p className="mt-1 text-sm text-muted-foreground">{window.previousLabel}. Current calendar periods compare the same elapsed time.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground"><tr><th className="px-5 py-3">Measure</th><th className="px-3 py-3 text-right">Now</th><th className="px-3 py-3 text-right">Before</th><th className="px-5 py-3 text-right">Change</th></tr></thead>
              <tbody className="divide-y divide-border">{comparison.map(row => (
                <tr key={row.label}><th scope="row" className="px-5 py-3 font-medium text-foreground">{row.label}</th><td className="px-3 py-3 text-right tabular-nums">{number(row.current)}</td><td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{number(row.previous)}</td><td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{changeLabel(row.current, row.previous)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-5 sm:px-6">
          <h2 className="text-lg font-semibold text-foreground">Teaching by Module</h2>
          <p className="mt-1 text-sm text-muted-foreground">Teachers are counted once per Module when they taught a session in this period.</p>
        </div>
        {moduleRows.length === 0 ? <p className="px-5 py-8 text-sm text-muted-foreground sm:px-6">No published lessons to report yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[870px] text-left text-sm">
            <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground"><tr><th className="px-5 py-3">Track / Module</th><th className="px-3 py-3 text-right">Lessons</th><th className="px-3 py-3 text-right">Sessions</th><th className="px-3 py-3 text-right">Check-ins</th><th className="px-3 py-3 text-right">Completed</th><th className="px-5 py-3">Teachers</th></tr></thead>
            <tbody className="divide-y divide-border">{moduleRows.map(row => (
              <tr key={row.key}>
                <th scope="row" className="px-5 py-3 font-medium text-foreground"><span className="block text-xs font-normal text-muted-foreground">{row.track}</span>{row.module}</th>
                <td className="px-3 py-3 text-right tabular-nums">{row.lessons}</td><td className="px-3 py-3 text-right tabular-nums">{row.sessions}</td><td className="px-3 py-3 text-right tabular-nums">{row.checkins}</td><td className="px-3 py-3 text-right tabular-nums">{row.completions}</td>
                <td className="max-w-[260px] px-5 py-3"><span className="font-semibold tabular-nums">{row.teachers.length}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{row.teachers.join(', ') || 'No sessions taught'}</span></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  )
}
