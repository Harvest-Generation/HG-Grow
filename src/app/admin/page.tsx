import React from 'react'
import { Users, AlertCircle, CheckCircle, Sparkles, Activity, ArrowRight } from 'lucide-react'
import { getDashboardStats } from '@/lib/actions/dashboard.actions'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'
import { CompletionChart } from '@/components/admin/CompletionChart'
import Link from 'next/link'

export default async function AdminDashboard() {
  const result = await getDashboardStats()
  const stats = result.success ? result.data : null

  const statCards = [
    {
      name: 'Community Size',
      value: stats?.totalLearners ?? '—',
      description: 'Total active learners'
    },
    {
      name: 'Weekly Engagement',
      value: stats?.activeLearners ?? '—',
      description: 'Active in last 7 days'
    },
    {
      name: 'Mastery Level',
      value: stats ? `${stats.completionRate}%` : '—',
      description: 'Average progression'
    },
    {
      name: 'Status Check',
      value: stats?.inactiveLearners ?? '—',
      description: 'Require follow-up'
    },
  ]

  function friendlyEvent(event: string): string {
    return event
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
  }

  return (
    <div className="space-y-24 max-w-6xl mx-auto">
      {/* Editorial Header */}
      <div className="space-y-4 max-w-2xl">
        <h2 className="text-6xl font-serif leading-[0.9] tracking-tighter">
          System <br />
          <span className="italic opacity-60 pl-12">Overview</span>
        </h2>
        <p className="text-muted-foreground text-sm font-serif italic pl-1">
          Tracking the spiritual progression and engagement of the Harvest Generation community.
        </p>
      </div>

      {/* Modern Grid Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-100 border border-slate-100 shadow-minimal">
        {statCards.map((stat) => (
          <div key={stat.name} className="bg-white p-10 space-y-2">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{stat.name}</p>
            <p className="text-4xl font-serif tracking-tighter">{stat.value}</p>
            <p className="text-[10px] text-muted-foreground/60 italic">{stat.description}</p>
          </div>
        ))}
      </div>

      {/* Main Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-20">
        <div className="lg:col-span-8 space-y-12">
          <div className="space-y-2 border-b border-slate-50 pb-6">
            <h3 className="text-2xl font-serif tracking-tight flex items-center gap-3">
              Growth Velocity 
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground opacity-40">Metric</span>
            </h3>
            <p className="text-xs text-muted-foreground italic font-serif">Completion trends across all curriculum modules.</p>
          </div>
          
          <div className="p-2 border border-slate-50 bg-slate-50/30">
            <div className="bg-white p-10">
               {stats?.moduleAnalytics && stats.moduleAnalytics.length > 0 ? (
                 <CompletionChart data={stats.moduleAnalytics} />
               ) : (
                 <div className="h-[300px] flex items-center justify-center border border-dashed border-slate-100">
                    <p className="text-muted-foreground text-xs italic font-serif">Awaiting community data...</p>
                 </div>
               )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-12">
          <div className="space-y-2 border-b border-slate-50 pb-6">
            <h3 className="text-2xl font-serif tracking-tight">Recent Ledger</h3>
            <p className="text-xs text-muted-foreground italic font-serif">A live feed of platform activity.</p>
          </div>
          
          <div className="space-y-8 max-h-[500px] overflow-y-auto pr-4 scrollbar-thin">
            {!stats || stats.recentActivity.length === 0 ? (
              <p className="text-muted-foreground text-xs italic font-serif">The ledger is empty.</p>
            ) : (
              stats.recentActivity.map((activity) => (
                <div key={activity.id} className="group space-y-1.5 border-l border-slate-100 pl-6 relative">
                  <div className="absolute left-[-4.5px] top-1.5 w-2 h-2 rounded-full bg-slate-200 group-hover:bg-primary transition-colors" />
                  <p className="text-[13px] leading-tight font-serif">
                    <span className="font-bold">{activity.userFullName || 'User'}</span>{' '}
                    <span className="text-muted-foreground italic">{friendlyEvent(activity.event)}</span>
                  </p>
                  <p className="text-[9px] text-muted-foreground/60 font-bold uppercase tracking-widest">
                    {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Leadership Section */}
      <div className="space-y-12">
        <div className="space-y-2 border-b border-slate-50 pb-6 flex items-end justify-between">
           <h3 className="text-2xl font-serif tracking-tight italic opacity-60">Leadership Impact</h3>
           <Link href="/admin/users" className="text-[10px] font-bold uppercase tracking-widest hover:underline transition-all flex items-center gap-2">
             Directory <ArrowRight className="w-3 h-3" />
           </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
          {!stats?.teacherSummaries || stats.teacherSummaries.length === 0 ? (
            <div className="col-span-full py-20 text-center border border-dashed border-slate-100 rounded-none bg-slate-50/20">
               <p className="text-muted-foreground text-xs italic font-serif">No teacher records found.</p>
            </div>
          ) : (
            stats.teacherSummaries.map((teacher) => (
              <div key={teacher.teacherName} className="space-y-6 group">
                <div className="space-y-1">
                  <h4 className="text-lg font-serif font-medium group-hover:pl-2 transition-all duration-500 border-l-0 group-hover:border-l group-hover:border-primary">{teacher.teacherName}</h4>
                  <div className="flex justify-between items-center text-[10px] text-muted-foreground uppercase tracking-widest font-bold">
                    <span>{teacher.learnerCount} Learners</span>
                    <span>{teacher.avgProgress}% Avg</span>
                  </div>
                </div>
                <div className="h-px bg-slate-100 w-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-1000 ease-out"
                    style={{ width: `${teacher.avgProgress}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
