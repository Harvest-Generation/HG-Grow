import { formatInAppZone } from '@/lib/datetime'
import { Activity, BookOpen, CalendarCheck, CheckCircle2, Download, Layers, ShieldAlert, Users } from 'lucide-react'
import { requirePermission } from '@/lib/auth/authorization'
import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import type { MonthlyPoint } from '@/lib/reporting/metrics'

export const dynamic = 'force-dynamic'

const formatNumber = (value: number) => new Intl.NumberFormat('en-US').format(value)

// One series per chart (never a dual axis); values also appear in the table below.
function MonthlyBars({ title, points, pick, barClass }: {
  title: string; points: MonthlyPoint[]; pick: (point: MonthlyPoint) => number; barClass: string
}) {
  const max = Math.max(1, ...points.map(pick))
  return (
    <figure className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <figcaption className="text-base font-semibold text-foreground">{title}</figcaption>
      <div className="mt-6 grid h-48 items-end gap-1 border-b border-border/70" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {points.map(point => (
          <div key={point.month} className="group relative flex h-full flex-col justify-end" title={`${point.label}: ${pick(point)}`}>
            <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 rounded bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background opacity-0 transition-opacity group-hover:opacity-100">
              {pick(point)}
            </span>
            <div className={`mx-auto w-2/3 rounded-t-sm ${barClass}`} style={{ height: `${(pick(point) / max) * 100}%`, minHeight: pick(point) ? 4 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-1 text-center text-xs text-muted-foreground" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {points.map(point => <span key={point.month} className="truncate">{point.label}</span>)}
      </div>
    </figure>
  )
}

export default async function AnalyticsPage() {
  const { supabase } = await requirePermission('view_analytics')
  const [result, { data: canExport }] = await Promise.all([
    getAdminAnalytics(),
    supabase.rpc('has_admin_permission', { requested_permission: 'export_analytics' }),
  ])

  if (!result.success) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border bg-card px-6 py-12 text-center">
        <ShieldAlert className="w-10 h-10 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Analytics unavailable</h2>
        <p className="text-slate-500">{result.error}</p>
      </div>
    )
  }
  const data = result.data

  const kpis = [
    { label: 'Active learners', value: data.activeLearners, detail: `of ${formatNumber(data.totalLearners)} learners, last 7 days`, icon: Activity },
    { label: 'Sessions held', value: data.sessionsHeld, detail: `${formatNumber(data.sessionAttendances)} check-ins in total`, icon: CalendarCheck },
    { label: 'Module completions', value: data.uniqueCompletions, detail: `${formatNumber(data.completionsThisYear)} this year · unique learner + Module`, icon: CheckCircle2 },
    { label: 'Curriculum', value: data.totalModules, detail: `published Modules across ${data.totalTracks} Tracks`, icon: BookOpen },
  ]

  return (
    <div className="space-y-10 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-800">Platform Analytics</h1>
          <p className="text-slate-500 mt-2 max-w-3xl">
            Sessions, attendance and Module completion across the organization. A completion is counted once per learner and Module, however many sessions they attend.
          </p>
        </div>
        {canExport && (
          <div className="flex flex-wrap gap-2">
            <a href="/api/reports/completions?format=csv" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-slate-50 whitespace-nowrap">
              <Download className="w-4 h-4" aria-hidden="true" />Export CSV
            </a>
            <a href="/api/reports/completions?format=json" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-slate-50 whitespace-nowrap">
              <Download className="w-4 h-4" aria-hidden="true" />Export JSON
            </a>
          </div>
        )}
      </div>

      <section aria-label="Key figures" className="admin-metrics grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(kpi => (
          <div key={kpi.label} className="bg-card p-5 first:p-6">
            <kpi.icon className="w-5 h-5 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-600">{kpi.label}</p>
            <p className="metric-value text-3xl font-semibold text-slate-900 tabular-nums">{formatNumber(kpi.value)}</p>
            <p className="text-xs text-slate-500 mt-1">{kpi.detail}</p>
          </div>
        ))}
      </section>

      <section aria-label="Monthly trends" className="grid gap-6 lg:grid-cols-2">
        <MonthlyBars title="Sessions per month" points={data.monthly} pick={point => point.sessions} barClass="bg-primary" />
        <MonthlyBars title="Check-ins per month" points={data.monthly} pick={point => point.attendances} barClass="bg-slate-500" />
      </section>
      <details className="rounded-xl border border-border bg-card p-5 text-sm sm:p-6">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-foreground">Monthly figures as a table</summary>
        <table className="mt-4 w-full text-left">
          <thead className="text-xs font-semibold text-slate-600"><tr><th className="px-3 py-3">Month</th><th className="px-3 py-3 text-right">Sessions</th><th className="px-3 py-3 text-right">Check-ins</th></tr></thead>
          <tbody>{data.monthly.map(point => (
            <tr key={point.month} className="border-t"><td className="px-3 py-3">{point.label}</td><td className="px-3 py-3 text-right tabular-nums">{point.sessions}</td><td className="px-3 py-3 text-right tabular-nums">{point.attendances}</td></tr>
          ))}</tbody>
        </table>
      </details>

      <div className="grid gap-8">
        <section className="overflow-hidden rounded-xl border bg-white">
          <div className="px-6 py-5 border-b">
            <h2 className="text-lg font-bold text-slate-800">Completion by Track</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">Tracks are never counted as completions; only their Modules are.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-[720px] w-full text-left text-sm leading-6">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr><th className="px-4 py-3">Track</th><th className="px-4 py-3 text-right">Modules</th><th className="px-4 py-3 text-right">Completions</th><th className="px-4 py-3 text-right">Learners with a completion</th></tr>
              </thead>
              <tbody className="divide-y">
                {data.completionByTrack.map(track => (
                  <tr key={track.trackId}><td className="px-4 py-3 font-semibold text-slate-800">{track.trackTitle}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{track.modules}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{track.completions}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{track.learnersCompleted}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-white">
          <div className="px-6 py-5 border-b">
            <h2 className="text-lg font-bold text-slate-800">Teaching activity</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">From sessions actually taught, not permissions held.</p>
          </div>
          {data.teachingActivity.length === 0 ? <p className="p-6 text-sm text-slate-500">No sessions taught yet.</p> : (
            <div className="overflow-x-auto">
              <table className="min-w-[720px] w-full text-left text-sm leading-6">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr><th className="px-4 py-3">Admin</th><th className="px-4 py-3 text-right">Sessions</th><th className="px-4 py-3 text-right">Learners</th><th className="px-4 py-3 text-right">Modules</th></tr>
                </thead>
                <tbody className="divide-y">
                  {data.teachingActivity.map(row => (
                    <tr key={row.adminName}><td className="px-4 py-3 font-semibold text-slate-800">{row.adminName}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{row.sessionsTaught}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{row.uniqueLearners}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{row.modulesTaught}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="px-6 py-5 border-b flex items-center gap-2"><Layers className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-800">Module performance</h2></div>
        <div className="overflow-x-auto">
          <table className="min-w-[960px] w-full text-left text-sm leading-6">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr><th className="px-4 py-3">Track</th><th className="px-4 py-3">Module</th><th className="px-4 py-3 text-right">Sessions held</th><th className="px-4 py-3 text-right">Unique attendees</th><th className="px-4 py-3 text-right">Unique completions</th><th className="px-4 py-3">Latest session</th></tr>
            </thead>
            <tbody className="divide-y">
              {data.modulePerformance.map(module => (
                <tr key={module.moduleId}>
                  <td className="px-4 py-3 text-slate-600">{module.trackTitle ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-800">{module.moduleCode && <span className="font-mono text-xs text-slate-500 mr-1">{module.moduleCode}</span>}{module.moduleTitle}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{module.sessionsHeld}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{module.uniqueAttendees}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{module.uniqueCompleted}</td>
                  <td className="px-4 py-3 text-slate-600">{module.latestSession ? formatInAppZone(module.latestSession, 'd MMM yyyy') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-slate-400"><Users className="inline w-3 h-3 mr-1" aria-hidden="true" />Active learners: Learner accounts with learner-originated activity (sign-in, study, check-in) in the last 7 days.</p>
    </div>
  )
}
