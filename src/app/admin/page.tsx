import { requirePermission } from '@/lib/auth/authorization'
import React from 'react'
import { Users, AlertCircle, CheckCircle, Sparkles, Activity, ArrowRight, TrendingUp } from 'lucide-react'
import { getDashboardStats } from '@/lib/actions/dashboard.actions'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'
import dynamic from 'next/dynamic'
import Link from 'next/link'

const CompletionChart = dynamic(() => import('@/components/admin/CompletionChart').then(mod => mod.CompletionChart), {
  loading: () => <div className="w-full h-[300px] bg-slate-50/50 animate-pulse rounded-2xl" />
})

const StatusPieChart = dynamic(() => import('@/components/admin/StatusPieChart').then(mod => mod.StatusPieChart), {
  loading: () => <div className="w-full h-[300px] bg-slate-50/50 animate-pulse rounded-2xl" />
})

export default async function AdminDashboard() {
  await requirePermission('view_analytics')

  const result = await getDashboardStats()
  const stats = result.success ? result.data : null

  const statCards = [
    {
      name: 'Community Size',
      value: stats?.totalLearners ?? '—',
      description: 'Total active learners',
      icon: Users,
      color: 'text-blue-600',
      bg: 'bg-blue-100'
    },
    {
      name: 'Weekly Engagement',
      value: stats?.activeLearners ?? '—',
      description: 'Active in last 7 days',
      icon: Activity,
      color: 'text-emerald-700',
      bg: 'bg-emerald-100'
    },
    {
      name: 'Learning the Word',
      value: stats ? `${stats.completionRate}%` : '—',
      description: 'Learners actively engaged',
      icon: TrendingUp,
      color: 'text-amber-700',
      bg: 'bg-amber-100'
    },
    {
      name: 'Status Check',
      value: stats?.inactiveLearners ?? '—',
      description: 'Require follow-up',
      icon: AlertCircle,
      color: 'text-rose-700',
      bg: 'bg-rose-100'
    },
  ]

  function friendlyEvent(event: string): string {
    return event
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
  }

  const hasStatusData = stats?.learnerStatuses && (stats.learnerStatuses.completed > 0 || stats.learnerStatuses.inProgress > 0 || stats.learnerStatuses.notStarted > 0)
  
  const learnerStatusData = [
    { name: 'Completed', value: stats?.learnerStatuses?.completed ?? 0, color: '#10b981' },
    { name: 'In Progress', value: stats?.learnerStatuses?.inProgress ?? 0, color: '#3b82f6' },
    { name: 'Not Started', value: stats?.learnerStatuses?.notStarted ?? 0, color: '#f43f5e' },
  ].filter(d => d.value > 0) // Recharts pie fails or looks weird with only 0s

  return (
    <div className="space-y-12 md:space-y-20 animate-in fade-in duration-700 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b pb-10">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
            System Overview
          </h2>
          <p className="text-slate-500 text-lg">
            Tracking the spiritual progression and engagement of the Harvest Generation community.
          </p>
        </div>
      </div>

      {/* Modern Grid Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <div key={stat.name} className="glass-panel p-8 rounded-2xl shadow-sm hover:shadow-bespoke hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
            <div className={`absolute top-0 right-0 w-24 h-24 ${stat.bg} rounded-full blur-2xl -mr-8 -mt-8 opacity-50 group-hover:scale-105 transition-transform duration-700`} />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{stat.name}</p>
                <div className={`w-8 h-8 rounded-full ${stat.bg} ${stat.color} flex items-center justify-center`}>
                   <stat.icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-5xl font-extrabold text-slate-800 tracking-tighter tabular-nums">{stat.value}</p>
              <p className="text-xs text-slate-500 font-medium">{stat.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
            <div className="flex items-center gap-4">
               <div className="p-3 bg-blue-100 text-blue-600 rounded-full"><TrendingUp className="w-6 h-6" /></div>
               <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Growth Velocity</h3>
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-slate-500 bg-slate-50 px-3 py-1 rounded-full">Metric</span>
          </div>
          
          <div className="glass-panel p-8 rounded-2xl shadow-sm h-[400px] flex flex-col">
             {stats?.moduleAnalytics && stats.moduleAnalytics.length > 0 ? (
               <div className="-ml-4 flex-1 overflow-hidden"><CompletionChart data={stats.moduleAnalytics} /></div>
             ) : (
               <div className="h-full flex items-center justify-center border bg-white rounded-3xl flex-1">
                  <p className="text-slate-500 font-medium">Awaiting community data...</p>
               </div>
             )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border">
             <div className="p-3 bg-slate-200 text-slate-600 rounded-full"><Activity className="w-6 h-6" /></div>
             <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Recent Ledger</h3>
          </div>
          
          <div className="glass-panel p-8 rounded-2xl shadow-sm h-[400px] overflow-hidden flex flex-col">
            <div className="space-y-6 overflow-y-auto pr-4 flex-1">
              {!stats || stats.recentActivity.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <p className="text-slate-500 font-medium">The ledger is empty.</p>
                </div>
              ) : (
                stats.recentActivity.map((activity) => (
                  <div key={activity.id} className="group flex gap-4">
                    <div className="w-2 h-2 rounded-full bg-slate-200 mt-2 flex-shrink-0 group-hover:bg-blue-500 transition-colors shadow-sm" />
                    <div>
                      <p className="text-sm font-medium text-slate-800 leading-tight mb-1">
                        <span className="font-bold">{activity.userFullName || 'User'}</span>{' '}
                        <span className="text-slate-500">{friendlyEvent(activity.event)}</span>
                      </p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-6">
          <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
            <div className="flex items-center gap-4">
               <div className="p-3 bg-indigo-100 text-indigo-600 rounded-full"><Users className="w-6 h-6" /></div>
               <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Learner Status</h3>
            </div>
          </div>
          
          <div className="glass-panel p-8 rounded-2xl shadow-sm h-[400px] flex flex-col items-center justify-center">
            {hasStatusData ? (
              <StatusPieChart data={learnerStatusData} />
            ) : (
              <div className="h-full flex items-center justify-center w-full border bg-white rounded-3xl flex-1">
                  <p className="text-slate-500 font-medium">Awaiting progress data...</p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
            <div className="flex items-center gap-4">
               <div className="p-3 bg-violet-100 text-violet-600 rounded-full"><Sparkles className="w-6 h-6" /></div>
               <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Drop-off Risk</h3>
            </div>
          </div>
          
          <div className="glass-panel p-8 rounded-2xl shadow-sm h-[400px] overflow-hidden flex flex-col">
            <div className="space-y-4 overflow-y-auto flex-1 pr-2">
              {!stats?.moduleDropOff || stats.moduleDropOff.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <p className="text-slate-500 font-medium">No drop-off data available.</p>
                </div>
              ) : (
                stats.moduleDropOff.map((mod) => (
                  <div key={mod.id} className="bg-white border rounded-xl p-4 shadow-sm flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm mb-1">{mod.title}</h4>
                      <p className="text-xs text-slate-500">{mod.completedCount} / {mod.totalLearners} completed</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-extrabold text-rose-600">{mod.dropOffRate}%</p>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Drop-off</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Leadership Section */}
      <div className="space-y-8">
        <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
           <div className="flex items-center gap-4">
              <div className="p-3 bg-amber-100 text-amber-700 rounded-full"><Users className="w-6 h-6" /></div>
              <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Leadership Impact</h3>
           </div>
           <Link href="/admin/users" className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-widest flex items-center gap-2">
              Directory <ArrowRight className="w-4 h-4" />
           </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {!stats?.teacherSummaries || stats.teacherSummaries.length === 0 ? (
            <div className="col-span-full py-20 text-center border bg-white rounded-xl">
               <p className="text-slate-500 font-medium">No teacher records found.</p>
            </div>
          ) : (
            stats.teacherSummaries.map((teacher) => (
              <div key={teacher.teacherName} className="glass-panel p-8 rounded-[2rem] shadow-sm hover:shadow-bespoke hover:-translate-y-1 transition-all duration-300 group">
                <div className="space-y-4">
                  <h4 className="text-xl font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{teacher.teacherName}</h4>
                  <div className="flex justify-between items-center text-xs text-slate-500 uppercase tracking-widest font-bold">
                    <span className="bg-slate-100 px-3 py-1 rounded-full">{teacher.learnerCount} Learners</span>
                    <span className="text-blue-600">{teacher.avgProgress}% Avg</span>
                  </div>
                  <div className="h-2 bg-slate-100 w-full rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-all duration-1000 ease-out rounded-full"
                      style={{ width: `${teacher.avgProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
