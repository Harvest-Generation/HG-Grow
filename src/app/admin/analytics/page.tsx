import { requirePermission } from '@/lib/auth/authorization'
import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  GraduationCap,
  ShieldAlert,
  UserRoundCheck,
  Users,
} from 'lucide-react'

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value)
}

export default async function AnalyticsDashboard() {
  await requirePermission('view_analytics')

  const result = await getAdminAnalytics()

  if (!result.success) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-center border rounded-2xl bg-slate-50 border-slate-200">
        <ShieldAlert className="w-10 h-10 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Analytics unavailable</h2>
        <p className="text-slate-500">{result.error}</p>
      </div>
    )
  }

  const { data } = result
  const maxDailyEvents = Math.max(1, ...data.activityByDay.map(day => day.events))

  const statCards = [
    {
      label: 'Active learners',
      value: formatNumber(data.activeLearnerCount),
      detail: `${data.engagementRate}% of learners in the last 7 days`,
      icon: Activity,
      color: 'text-emerald-700',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Curriculum completion',
      value: `${data.overallCompletionRate}%`,
      detail: 'Completed learner-module opportunities',
      icon: CheckCircle2,
      color: 'text-blue-700',
      bg: 'bg-blue-50',
    },
    {
      label: 'Assignment coverage',
      value: `${data.assignmentCoverage}%`,
      detail: `${formatNumber(data.unassignedLearners)} learners without an active teacher`,
      icon: UserRoundCheck,
      color: 'text-violet-700',
      bg: 'bg-violet-50',
    },
    {
      label: 'Average completion time',
      value: data.averageCompletionTime === null ? '—' : `${data.averageCompletionTime}h`,
      detail: 'Only completions with valid start timestamps',
      icon: Clock3,
      color: 'text-amber-700',
      bg: 'bg-amber-50',
    },
  ]

  const contextStats = [
    { label: 'Learners', value: data.totalLearners, icon: Users },
    { label: 'Started learning', value: data.learnersStarted, icon: GraduationCap },
    { label: 'Published lessons', value: data.totalModules, icon: BookOpen },
    { label: 'Events hosted', value: data.eventCount, icon: CalendarCheck },
    { label: 'Event check-ins', value: data.eventAttendanceCount, icon: BarChart3 },
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-10 animate-in fade-in duration-700 pb-20">
      <div className="border-b pb-8">
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
          Platform Analytics
        </h2>
        <p className="text-slate-500 text-lg mt-2 max-w-3xl">
          A consistent view of active learners, curriculum progress, teacher coverage, and events.
        </p>
        <p className="text-xs text-slate-400 mt-3">
          Active means a learner generated a login or learning event during the rolling 7-day window.
          Teachers and admins are included because roles describe permissions, not learning participation.
          Only inactive and deleted accounts are excluded.
        </p>
      </div>

      <section aria-label="Key performance indicators" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {statCards.map(card => (
          <div key={card.label} className="bg-white rounded-2xl shadow-sm border p-6">
            <div className={`w-11 h-11 rounded-xl ${card.bg} ${card.color} flex items-center justify-center mb-5`}>
              <card.icon className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold tracking-widest text-slate-500 uppercase">{card.label}</p>
            <p className="text-4xl font-extrabold text-slate-800 tabular-nums mt-1">{card.value}</p>
            <p className="text-xs text-slate-500 mt-2">{card.detail}</p>
          </div>
        ))}
      </section>

      <section aria-label="Population totals" className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {contextStats.map(stat => (
          <div key={stat.label} className="rounded-xl border bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-slate-500">
              <stat.icon className="w-4 h-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">{stat.label}</span>
            </div>
            <p className="text-2xl font-extrabold text-slate-800 tabular-nums mt-2">
              {formatNumber(stat.value)}
            </p>
          </div>
        ))}
      </section>

      <section className="bg-white border rounded-2xl shadow-sm p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8">
          <div>
            <h3 className="text-2xl font-bold text-slate-800">Learning activity</h3>
            <p className="text-sm text-slate-500 mt-1">Genuine learner-origin events over the last 14 days.</p>
          </div>
          <p className="text-xs text-slate-400">Bar: events · Number: unique learners</p>
        </div>
        <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 h-52 items-end" role="img" aria-label="Fourteen day learner activity chart">
          {data.activityByDay.map(day => (
            <div key={day.date} className="h-full flex flex-col justify-end items-center gap-2 min-w-0">
              <span className="text-[10px] font-bold text-slate-600 tabular-nums">{day.activeLearners}</span>
              <div className="w-full h-36 flex items-end rounded-md bg-slate-50 overflow-hidden">
                <div
                  className="w-full bg-emerald-500/80 rounded-md min-h-0 transition-[height]"
                  style={{ height: `${(day.events / maxDailyEvents) * 100}%` }}
                  title={`${day.label}: ${day.events} events from ${day.activeLearners} learners`}
                />
              </div>
              <span className="text-[9px] text-slate-400 whitespace-nowrap">{day.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white border rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 md:p-8 border-b">
            <h3 className="text-2xl font-bold text-slate-800">Lesson performance</h3>
            <p className="text-sm text-slate-500 mt-1">
              Completion rate uses all active learners as the denominator.
            </p>
          </div>
          {data.modulePerformance.length === 0 ? (
            <p className="p-8 text-slate-500">No published lessons available.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Lesson</th>
                    <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Started</th>
                    <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Completed</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Completion</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.modulePerformance.map(module => (
                    <tr key={module.id}>
                      <td className="px-6 py-4 text-sm font-semibold text-slate-800">{module.title}</td>
                      <td className="px-4 py-4 text-sm text-slate-600 text-right tabular-nums">{module.started}</td>
                      <td className="px-4 py-4 text-sm text-slate-600 text-right tabular-nums">{module.completed}</td>
                      <td className="px-6 py-4 min-w-44">
                        <div className="flex items-center gap-3">
                          <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full bg-blue-500" style={{ width: `${module.completionRate}%` }} />
                          </div>
                          <span className="w-10 text-right text-sm font-bold text-slate-700 tabular-nums">
                            {module.completionRate}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border rounded-2xl shadow-sm p-6 md:p-8">
          <h3 className="text-2xl font-bold text-slate-800">Teacher load</h3>
          <p className="text-sm text-slate-500 mt-1 mb-6">Unique active learners per teacher.</p>
          {data.teacherStats.length === 0 ? (
            <p className="text-sm text-slate-500">No active assignments.</p>
          ) : (
            <div className="space-y-5">
              {data.teacherStats.map(teacher => (
                <div key={teacher.teacherName}>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-semibold text-slate-800 truncate">{teacher.teacherName}</p>
                    <p className="text-sm font-bold text-slate-700 tabular-nums">{teacher.learnerCount}</p>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                    {teacher.learners.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
