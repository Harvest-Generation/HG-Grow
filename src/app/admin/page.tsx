import React from 'react'
import { Plus, Search, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getDashboardStats } from '@/lib/actions/dashboard.actions'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'
import { CompletionChart } from '@/components/admin/CompletionChart'

export default async function AdminDashboard() {
  const result = await getDashboardStats()
  const stats = result.success ? result.data : null

  const statCards = [
    {
      name: 'Total Learners',
      value: stats?.totalLearners ?? '—',
      icon: Plus, // Temporary placeholder icon
    },
    {
      name: 'Active (7d)',
      value: stats?.activeLearners ?? '—',
      icon: Plus, // Temporary placeholder icon
    },
    {
      name: 'Inactive (>7d)',
      value: stats?.inactiveLearners ?? '—',
      icon: Plus, // Temporary placeholder icon
    },
    {
      name: 'Overall Completion',
      value: stats ? `${stats.completionRate}%` : '—',
      icon: Plus, // Temporary placeholder icon
    },
  ]

  function friendlyEvent(event: string): string {
    return event
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
  }

  return (
    <div className="space-y-6 md:space-y-10 pb-12">
      <div className="border-b border-slate-200/60 pb-6">
        <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">Admin Overview</h2>
        <p className="text-slate-500 text-sm mt-2">System metrics, learner progress, and community health.</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <div
            key={stat.name}
            className="border border-slate-200/60 p-4 md:p-5 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between mb-2 md:mb-4">
              <h3 className="text-[10px] md:text-xs font-medium text-slate-500 uppercase tracking-wider truncate mr-2">{stat.name}</h3>
            </div>
            <div className="text-xl md:text-3xl font-serif text-slate-900 tracking-tight">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-7">
        {/* Completion Chart */}
        <div className="lg:col-span-4 border border-slate-200/60 p-4 md:p-6 bg-white shadow-sm">
          <div className="mb-4 md:mb-6 border-b border-slate-100 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <h3 className="text-lg font-serif font-medium text-slate-900">Module Completion Rates</h3>
            <span className="text-[9px] text-slate-400 font-medium uppercase tracking-widest">% Completed by Total Learners</span>
          </div>
          {stats?.moduleAnalytics && stats.moduleAnalytics.length > 0 ? (
            <CompletionChart data={stats.moduleAnalytics} />
          ) : (
            <div className="flex items-center justify-center min-h-[300px]">
              <p className="text-slate-400 text-sm italic text-center">No module data available.</p>
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div className="lg:col-span-3 border border-slate-200/60 p-4 md:p-6 bg-white flex flex-col h-full shadow-sm">
          <div className="mb-4 md:mb-6 border-b border-slate-100 pb-4">
            <h3 className="text-lg font-serif font-medium text-slate-900">Activity Log</h3>
          </div>
          <div className="space-y-4 flex-1 overflow-y-auto max-h-[300px] md:max-h-[400px] pr-2 scrollbar-thin">
            {!stats || stats.recentActivity.length === 0 ? (
              <p className="text-slate-400 text-sm italic text-center py-10">No recent activity.</p>
            ) : (
              stats.recentActivity.map((activity) => {
                const name = activity.userFullName || 'Unknown'
                return (
                  <div key={activity.id} className="flex gap-4 items-start text-sm border-b border-slate-50/50 pb-3 last:border-0">
                    <div className="flex-1 space-y-0.5">
                      <p className="text-slate-700 leading-tight">
                        <span className="font-medium text-slate-900">{name}</span>{' '}
                        {friendlyEvent(activity.event)}
                      </p>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wide">
                        {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Module Avg Time */}
        <div className="border border-slate-200/60 p-4 md:p-6 bg-white shadow-sm">
          <div className="mb-4 md:mb-6 border-b border-slate-100 pb-4">
            <h3 className="text-lg font-serif font-medium text-slate-900">Avg. Completion Time</h3>
          </div>
          <div className="space-y-4 md:space-y-6">
            {!stats?.moduleAnalytics || stats.moduleAnalytics.length === 0 ? (
              <p className="text-slate-400 text-sm italic">No data available.</p>
            ) : (
              stats.moduleAnalytics.map((item) => (
                <div key={item.title} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                  <div className="flex items-center gap-3 truncate mr-4">
                    <span className="text-sm text-slate-800 truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-sm font-serif font-medium text-slate-900 whitespace-nowrap">{item.avgDaysToComplete} Days</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Teacher Summaries */}
        <div className="border border-slate-200/60 p-4 md:p-6 bg-white shadow-sm">
          <div className="mb-4 md:mb-6 border-b border-slate-100 pb-4">
            <h3 className="text-lg font-serif font-medium text-slate-900">Teacher Performance</h3>
          </div>
          <div className="space-y-4 md:space-y-6">
            {!stats?.teacherSummaries || stats.teacherSummaries.length === 0 ? (
              <p className="text-slate-400 text-sm italic text-center py-10">No teacher data available.</p>
            ) : (
              stats.teacherSummaries.map((teacher) => (
                <div key={teacher.teacherName} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-800 font-medium truncate mr-4">{teacher.teacherName}</span>
                    <span className="text-slate-500 text-[10px] md:text-xs whitespace-nowrap">
                      {teacher.learnerCount} L • {teacher.avgProgress}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 w-full rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-900 transition-all duration-1000 ease-out rounded-full"
                      style={{ width: `${teacher.avgProgress}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
