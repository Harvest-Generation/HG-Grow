import Link from 'next/link'
import { formatInAppZone } from '@/lib/datetime'
import { ArrowRight, CalendarCheck, CheckCircle2, Plus, Users, Activity } from 'lucide-react'
import { requireAdmin } from '@/lib/auth/authorization'
import { isSuperAdmin } from '@/lib/auth/roles'
import { listSessions } from '@/lib/actions/sessions.actions'
import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import { sessionPhase } from '@/lib/sessions/status'
import { SessionPhaseBadge } from '@/components/sessions/SessionPhaseBadge'
import type { SessionSummary } from '@/lib/actions/sessions.actions'

export const dynamic = 'force-dynamic'

function SessionList({ title, sessions, empty }: { title: string; sessions: SessionSummary[]; empty: string }) {
  return (
    <section className="rounded-2xl border bg-white shadow-sm overflow-hidden">
      <h2 className="px-6 py-4 border-b text-lg font-bold text-slate-800">{title}</h2>
      {sessions.length === 0 ? <p className="px-6 py-8 text-sm text-slate-500">{empty}</p> : (
        <ul className="divide-y">
          {sessions.map(session => (
            <li key={session.id}>
              <Link href={`/admin/sessions/${session.id}`} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{session.title}</p>
                  <p className="text-sm text-slate-500">
                    {session.moduleCode && <span className="font-mono text-xs mr-1">{session.moduleCode}</span>}{session.moduleTitle}
                    {' · '}{formatInAppZone(session.startsAt, 'EEE d MMM, HH:mm')}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1" title="Attendees"><Users className="w-4 h-4" aria-hidden="true" />{session.attendeeCount}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700" title="Completions granted"><CheckCircle2 className="w-4 h-4" aria-hidden="true" />{session.completionCount}</span>
                  <SessionPhaseBadge phase={sessionPhase(session)} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// Dashboard for Admins and Super Admins: sessions they host/teach (all, for
// Super Admins), plus an organization snapshot when View Analytics is granted.
export default async function AdminDashboardPage() {
  const { supabase, user } = await requireAdmin()
  const [sessions, { data: canHost }, { data: canViewAnalytics }] = await Promise.all([
    listSessions(),
    supabase.rpc('has_admin_permission', { requested_permission: 'manage_sessions' }),
    supabase.rpc('has_admin_permission', { requested_permission: 'view_analytics' }),
  ])
  const analytics = canViewAnalytics ? await getAdminAnalytics() : null

  const now = new Date()
  const upcoming = sessions.filter(session => session.status !== 'cancelled' && new Date(session.endsAt) >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 5)
  const recent = sessions.filter(session => session.status !== 'cancelled' && new Date(session.endsAt) < now).slice(0, 5)
  const taught = sessions.filter(session => session.teachers.some(teacher => teacher.id === user.id))
  const scope = isSuperAdmin(user.role) ? 'All sessions' : 'Your sessions'

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-800">Dashboard</h1>
          <p className="text-slate-500 mt-2">Welcome back{user.fullName ? `, ${user.fullName}` : ''}.</p>
        </div>
        <div className="flex gap-2">
          {canHost && (
            <Link href="/admin/sessions" className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 whitespace-nowrap">
              <Plus className="w-4 h-4" aria-hidden="true" />Host a Session
            </Link>
          )}
          <Link href="/admin/sessions" className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 whitespace-nowrap">
            {scope}<ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <section aria-label="Your teaching" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <CalendarCheck className="w-5 h-5 text-indigo-600" aria-hidden="true" />
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-500">Sessions you teach</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{taught.length}</p>
        </div>
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <Users className="w-5 h-5 text-indigo-600" aria-hidden="true" />
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-500">Check-ins at your sessions</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{taught.reduce((sum, session) => sum + session.attendeeCount, 0)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-500">Completions granted</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{taught.reduce((sum, session) => sum + session.completionCount, 0)}</p>
        </div>
      </section>

      {analytics?.success && (
        <section aria-label="Organization snapshot" className="rounded-2xl border bg-slate-50 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2"><Activity className="w-4 h-4" aria-hidden="true" />Organization</h2>
            <Link href="/admin/analytics" className="text-sm font-semibold text-indigo-600 hover:underline">Analytics</Link>
          </div>
          <dl className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ['Active learners (7 days)', analytics.data.activeLearners],
              ['Sessions held', analytics.data.sessionsHeld],
              ['Completions this year', analytics.data.completionsThisYear],
              ['Published Modules', analytics.data.totalModules],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="text-2xl font-extrabold text-slate-900 tabular-nums">{value}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <SessionList title="Upcoming sessions" sessions={upcoming} empty="No upcoming sessions." />
        <SessionList title="Recent sessions" sessions={recent} empty="No past sessions yet." />
      </div>
    </div>
  )
}
