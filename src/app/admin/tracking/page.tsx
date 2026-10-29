import { formatInAppZone } from '@/lib/datetime'
import Link from 'next/link'
import { CalendarCheck, CheckCircle2, Layers } from 'lucide-react'
import { requireAdmin } from '@/lib/auth/authorization'
import { getTrackingReport } from '@/lib/actions/tracking.actions'
import { parseReportFilters } from '@/lib/reporting/filters'
import { APP_TIME_ZONE } from '@/lib/datetime'
import { ReportFilterForm } from '@/components/reporting/ReportFilterForm'
import { SessionPhaseBadge } from '@/components/sessions/SessionPhaseBadge'
import { sessionPhase } from '@/lib/sessions/status'

export const dynamic = 'force-dynamic'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function TrackingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin()
  const params = await searchParams
  const filters = parseReportFilters(params, new Date(), APP_TIME_ZONE)
  const result = await getTrackingReport(filters)

  if (!result.success) {
    return <div className="p-12 text-center border bg-white rounded-xl text-slate-500">{result.error}</div>
  }
  const report = result.data
  const raw = (key: string) => (typeof params[key] === 'string' ? params[key] as string : undefined)

  const kpis = [
    { label: `Sessions in ${MONTHS[report.sessionsThisMonth.month - 1]} ${report.sessionsThisMonth.year}`, value: report.sessionsThisMonth.count, icon: CalendarCheck, hint: 'Non-cancelled sessions starting that month' },
    { label: `Module completions in ${report.annualCompletions.year}`, value: report.annualCompletions.count, icon: CheckCircle2, hint: report.scope === 'organization' ? 'Unique learner + Module completions' : 'Unique completions granted by your sessions' },
    { label: 'Sessions in view', value: report.sessions.length, icon: Layers, hint: 'Matching the filters below' },
  ]

  return (
    <div className="space-y-8 pb-20">
      <div className="border-b pb-6">
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-800">Session Tracking</h1>
        <p className="text-slate-500 mt-2 max-w-3xl">
          Curriculum Sessions, attendance and Module completion.
          {report.scope === 'organization' ? ' Showing the whole organization.' : ' Showing sessions you host or teach.'}
        </p>
      </div>

      <ReportFilterForm action="/admin/tracking" filters={filters} dates={{ from: raw('from'), to: raw('to') }}
        tracks={report.options.tracks} modules={report.options.modules} teachers={report.options.teachers} />

      <section aria-label="Key figures" className="admin-metrics grid gap-0 sm:grid-cols-3 overflow-hidden rounded-xl border bg-white">
        {kpis.map(kpi => (
          <div key={kpi.label} className="border-b sm:border-b-0 sm:border-r p-5 first:bg-primary/5 last:border-0">
            <kpi.icon className="w-5 h-5 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-600">{kpi.label}</p>
            <p className="metric-value text-3xl font-semibold text-slate-900 tabular-nums">{kpi.value}</p>
            <p className="text-xs text-slate-500 mt-1">{kpi.hint}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border bg-white overflow-hidden">
        <h2 className="px-6 py-4 border-b text-lg font-bold text-slate-800">Session participation</h2>
        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 whitespace-nowrap">
              <tr>
                <th className="px-2 py-2">Session</th><th className="px-2 py-2">Track</th><th className="px-2 py-2">Module</th>
                <th className="px-2 py-2">Date</th><th className="px-2 py-2">Teachers</th>
                <th className="px-2 py-2 text-right">Attendees</th><th className="px-2 py-2 text-right" title="Completions granted by this session">Completions</th><th className="px-2 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {report.sessions.length === 0 && <tr><td colSpan={8} className="px-6 py-10 text-center text-slate-500">No sessions match these filters.</td></tr>}
              {report.sessions.map(session => (
                <tr key={session.id} className="hover:bg-slate-50">
                  <td className="px-2 py-2 font-semibold min-w-[8rem]"><Link href={`/admin/sessions/${session.id}`} className="hover:text-primary hover:underline">{session.title}</Link></td>
                  <td className="px-2 py-2 text-slate-600 whitespace-nowrap">{session.trackTitle ?? '—'}</td>
                  <td className="px-2 py-2 text-slate-700 min-w-[8.5rem]">{session.moduleCode && <span className="font-mono text-xs text-slate-500 mr-1">{session.moduleCode}</span>}{session.moduleTitle}</td>
                  <td className="px-2 py-2 text-slate-600 whitespace-nowrap">{formatInAppZone(session.starts_at, 'd MMM yyyy')}</td>
                  <td className="px-2 py-2 text-slate-600 min-w-[6.5rem]">{session.teacherNames.join(', ') || '—'}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{session.attendees}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{session.completionsGranted}</td>
                  <td className="px-2 py-2 whitespace-nowrap"><SessionPhaseBadge phase={sessionPhase({ status: session.status, startsAt: session.starts_at, endsAt: session.ends_at })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border bg-white overflow-hidden">
        <div className="px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-slate-800">Module performance</h2>
          <p className="text-xs text-slate-500">Sessions held in the period; unique learners attending and completing. No completion rate is shown because Modules have no fixed enrolment.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 whitespace-nowrap">
              <tr>
                <th className="px-2 py-2">Track</th><th className="px-2 py-2">Module</th><th className="px-2 py-2 text-right">Sessions</th>
                <th className="px-2 py-2 text-right" title="Unique learners attending">Attendees</th><th className="px-2 py-2 text-right" title="Unique learners completing">Completions</th><th className="px-2 py-2">Latest session</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {report.modules.length === 0 && <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-500">No Modules match these filters.</td></tr>}
              {report.modules.map(module => (
                <tr key={module.moduleId}>
                  <td className="px-2 py-2 text-slate-600 whitespace-nowrap">{module.trackTitle ?? '—'}</td>
                  <td className="px-2 py-2 text-slate-800 min-w-[10rem]">{module.moduleCode && <span className="font-mono text-xs text-slate-500 mr-1">{module.moduleCode}</span>}{module.moduleTitle}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{module.sessionsHeld}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{module.uniqueAttendees}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{module.uniqueCompleted}</td>
                  <td className="px-2 py-2 text-slate-600 whitespace-nowrap">{module.latestSession ? formatInAppZone(module.latestSession, 'd MMM yyyy') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
