import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import { Users, BookOpen, Activity, ShieldAlert } from 'lucide-react'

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
    <div className="max-w-7xl mx-auto space-y-12 animate-in fade-in duration-700 pb-20">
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


    </div>
  )
}
