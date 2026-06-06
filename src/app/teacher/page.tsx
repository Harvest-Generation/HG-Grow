import React from 'react'
import { 
  Users, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  ChevronRight,
  MessageSquare,
  BookOpen,
  Sparkles,
  Activity,
  ArrowRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getTeacherDashboardData } from '@/lib/actions/teacher.actions'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'

export default async function TeacherDashboard() {
  const result = await getTeacherDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-20 text-center border border-slate-100 bg-slate-50/20">
        <p className="text-slate-300 font-serif italic text-sm">Records offline: {result.error}</p>
      </div>
    )
  }

  const { stats, learners, recentActivity } = result.data

  const statCards = [
    { name: 'Active Cohort', value: stats.assignedLearners, description: 'Directly assigned' },
    { name: 'Completed Today', value: stats.completedToday, description: 'Module milestones' },
    { name: 'Dormant', value: stats.inactiveLearners, description: 'Inactive > 7 days' },
  ]

  return (
    <div className="space-y-32 max-w-6xl mx-auto">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-xl">
          <h2 className="text-6xl font-serif leading-[0.9] tracking-tighter">
            Teacher <br />
            <span className="italic opacity-60 pl-12">Console</span>
          </h2>
          <p className="text-muted-foreground text-sm font-serif italic pl-1">
            Nurturing and overseeing the spiritual development of your assigned learners.
          </p>
        </div>
      </div>

      <div className="grid gap-px bg-slate-100 border border-slate-100 shadow-minimal md:grid-cols-3">
        {statCards.map((stat) => (
          <div key={stat.name} className="bg-white p-12 space-y-3 group hover:bg-slate-50 transition-colors duration-500">
            <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] leading-none">{stat.name}</p>
            <p className="text-5xl font-serif tracking-tighter tabular-nums leading-none">{stat.value}</p>
            <p className="text-[10px] text-muted-foreground/60 italic font-serif">{stat.description}</p>
          </div>
        ))}
      </div>

      <div className="space-y-12">
        <div className="p-1 flex flex-col md:flex-row md:items-center justify-between gap-8 border-b border-slate-50 pb-8">
          <div className="space-y-2">
            <h3 className="text-3xl font-serif tracking-tight italic opacity-80">Cohort Overview</h3>
            <p className="text-xs text-muted-foreground italic font-serif leading-none">Real-time engagement across your active roster.</p>
          </div>
          <Link href="/teacher/learners">
            <Button variant="ghost" className="h-10 px-8 rounded-none text-[10px] font-bold uppercase tracking-[0.2em] border border-slate-100 hover:bg-primary hover:text-white transition-all">
              Full Registry <ArrowRight className="w-3.5 h-3.5 ml-3" />
            </Button>
          </Link>
        </div>
        
        <div className="bg-white border border-slate-100 shadow-premium overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/50 border-b border-slate-100">
                <tr>
                  <th className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] py-5 pl-10">Learner Identity</th>
                  <th className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] py-5">Active Pursuit</th>
                  <th className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] py-5 text-center">Status</th>
                  <th className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] py-5">Last Activity</th>
                  <th className="text-right text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em] py-5 pr-10">Console</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {learners.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-24 text-center text-slate-300 font-serif italic bg-slate-50/10">
                      No active assignments detected in your registry.
                    </td>
                  </tr>
                ) : (
                  learners.map((learner) => (
                    <tr key={learner.id} className="hover:bg-slate-50/50 transition-all duration-300 group">
                      <td className="py-6 pl-10">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-slate-900 flex items-center justify-center text-white text-[11px] font-bold shadow-minimal font-serif">
                            {learner.fullName?.[0] ?? '?'}
                          </div>
                          <span className="font-serif font-medium text-slate-900 text-base">{learner.fullName}</span>
                        </div>
                      </td>
                      <td className="py-6 text-slate-500 font-serif italic text-sm">
                        {learner.currentModule}
                      </td>
                      <td className="py-6 text-center">
                        <span className={cn(
                          "text-[9px] font-bold uppercase tracking-[0.15em] px-2.5 py-1 tabular-nums",
                          learner.status === 'active' ? "text-primary bg-slate-50 border border-slate-100" : "text-slate-300 bg-slate-50/50 border border-slate-50"
                        )}>
                          {learner.status}
                        </span>
                      </td>
                      <td className="py-6 text-slate-400 text-[10px] font-bold uppercase tracking-widest tabular-nums italic">
                        {learner.lastActive ? formatDistanceToNow(new Date(learner.lastActive), { addSuffix: true }) : 'N/A'}
                      </td>
                      <td className="py-6 text-right pr-10">
                        <Link href={`/teacher/learners/${learner.id}`}>
                          <button className="text-[10px] font-bold uppercase tracking-widest text-slate-300 hover:text-primary transition-colors">
                             [ Manage ]
                          </button>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid gap-16 lg:grid-cols-2 items-start pb-20">
        <div className="space-y-12">
          <div className="space-y-2 border-b border-slate-50 pb-8 flex items-center justify-between">
            <h3 className="text-2xl font-serif tracking-tight italic opacity-60">Journey Ledger</h3>
            <Activity className="w-4 h-4 text-slate-200" strokeWidth={1.5} />
          </div>
          <div className="space-y-10 max-h-[500px] overflow-y-auto pr-6 scrollbar-thin">
            {recentActivity.length === 0 ? (
              <p className="text-slate-300 text-xs italic font-serif">No activity recorded today.</p>
            ) : (
              recentActivity.map((activity) => (
                <div key={activity.id} className="group flex gap-6 items-start relative border-l border-slate-100 pl-8 ml-1">
                  <div className="absolute left-[-4.5px] top-1 w-2 h-2 rounded-full bg-slate-200 group-hover:bg-primary transition-colors duration-500" />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-[15px] text-slate-900 font-serif font-medium leading-none">{activity.userName}</p>
                      <span className="text-[9px] text-slate-300 font-bold uppercase tracking-widest whitespace-nowrap">{formatDistanceToNow(new Date(activity.time), { addSuffix: true })}</span>
                    </div>
                    <p className="text-[13px] text-muted-foreground font-serif italic leading-relaxed">{activity.action}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-12">
           <div className="space-y-2 border-b border-slate-50 pb-8 flex items-center justify-between">
              <h3 className="text-2xl font-serif tracking-tight italic opacity-60">Utilities</h3>
              <Sparkles className="w-4 h-4 text-slate-200" strokeWidth={1.5} />
           </div>
           
           <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-slate-100 border border-slate-100 shadow-minimal">
              <button className="bg-white p-10 flex flex-col items-center justify-center gap-6 group hover:bg-slate-50 transition-colors">
                <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                   <MessageSquare className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 group-hover:text-primary transition-colors">Broadcasting</span>
              </button>
              <button className="bg-white p-10 flex flex-col items-center justify-center gap-6 group hover:bg-slate-50 transition-colors">
                <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                   <CheckCircle className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 group-hover:text-primary transition-colors">Bulk Approval</span>
              </button>
              <button className="bg-white p-10 flex flex-col items-center justify-center gap-6 group hover:bg-slate-50 transition-colors">
                <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                   <Users className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 group-hover:text-primary transition-colors">Registry</span>
              </button>
              <button className="bg-white p-10 flex flex-col items-center justify-center gap-6 group hover:bg-slate-50 transition-colors">
                <div className="w-12 h-12 bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                   <BookOpen className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 group-hover:text-primary transition-colors">Manuscripts</span>
              </button>
           </div>
        </div>
      </div>
    </div>
  )
}
