import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import { Users, BookOpen, Activity, ShieldAlert, UserCheck } from 'lucide-react'

export default async function AnalyticsDashboard() {
  const result = await getAdminAnalytics()

  if (!result.success) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-center border rounded-2xl bg-slate-50 border-slate-200">
        <ShieldAlert className="w-10 h-10 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Access Denied</h2>
        <p className="text-slate-500">{result.error}</p>
      </div>
    )
  }

  const { data } = result

  const statCards = [
    {
      label: 'Total Learners',
      value: data.totalLearners,
      icon: Users,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
    },
    {
      label: 'Published Modules',
      value: data.totalModules,
      icon: BookOpen,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      label: 'Active This Week',
      value: data.activeLearnerCount,
      icon: Activity,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
  ]

  return (
    <div className="max-w-5xl mx-auto space-y-12 animate-in fade-in duration-700 pb-20">
      {/* Page Header */}
      <div className="border-b pb-10">
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
          Platform Analytics
        </h2>
        <p className="text-slate-500 text-lg mt-2">
          Track learner engagement, module progression, and teacher assignments across your community.
        </p>
      </div>

      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl shadow-sm border p-8 flex items-center gap-6 hover:shadow-md transition-shadow duration-300"
          >
            <div className={`p-4 rounded-2xl ${card.bg} flex-shrink-0`}>
              <card.icon className={`w-7 h-7 ${card.color}`} />
            </div>
            <div>
              <p className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-1">
                {card.label}
              </p>
              <p className="text-4xl font-extrabold text-slate-800 tabular-nums">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Teacher Assignment Breakdown */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-8 py-6 border-b">
            <h2 className="text-xl font-bold text-slate-800">Teacher Assignments</h2>
            <p className="text-sm text-slate-500 mt-1">
              Active learners per teacher based on formal assignments.
            </p>
          </div>

          <div className="flex-1">
            {data.teacherStats.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-3">
                <UserCheck className="w-8 h-8 text-slate-300" />
                <p className="text-slate-500 text-sm">No teacher assignments found yet.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.teacherStats.map((stat, idx) => (
                  <li key={idx} className="p-6 md:p-8 hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-bold text-slate-800">{stat.teacherName}</h3>
                      <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                        {stat.learnerCount} {stat.learnerCount === 1 ? 'learner' : 'learners'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {stat.learners.map((learner, lIdx) => (
                        <span
                          key={lIdx}
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white text-slate-700 border border-slate-200 shadow-sm"
                        >
                          {learner}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Formal Cohort Assignments Table */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col">
          <div className="bg-slate-50 px-8 py-6 border-b">
            <h2 className="text-xl font-bold text-slate-800">Cohort Directory</h2>
            <p className="text-sm text-slate-500 mt-1">
              Full mapping of learners to their assigned teachers.
            </p>
          </div>

          <div className="flex-1">
            {data.formalAssignments.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-3">
                <ShieldAlert className="w-8 h-8 text-slate-300" />
                <p className="text-slate-500 italic text-sm">
                  No formal teacher assignments in the database yet.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50/80 text-xs font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">
                      <th className="px-6 py-4">Learner</th>
                      <th className="px-6 py-4">Assigned Teacher</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.formalAssignments.map((assignment, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-800">{assignment.learnerName}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{assignment.learnerEmail}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {assignment.teacherName}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
