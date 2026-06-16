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
      <div className="p-20 text-center border border-slate-100 bg-slate-50/20 rounded-[2.5rem]">
        <p className="text-slate-400 font-medium text-sm">Records offline: {result.error}</p>
      </div>
    )
  }

  const { stats, learners, recentActivity } = result.data

  const statCards = [
    { name: 'Active Cohort', value: stats.assignedLearners, description: 'Directly assigned learners', icon: Users, color: 'blue' },
    { name: 'Completed Today', value: stats.completedToday, description: 'Module milestones', icon: CheckCircle, color: 'emerald' },
    { name: 'Dormant', value: stats.inactiveLearners, description: 'Inactive > 7 days', icon: Clock, color: 'amber' },
  ]

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 sm:px-6 md:px-8 pb-24 animate-in fade-in duration-700">
      
      {/* Header Section */}
      <div className="bg-white border rounded-[2.5rem] p-8 md:p-12 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
        <div className="absolute top-0 right-0 p-12 opacity-10 pointer-events-none">
          <Users className="w-64 h-64 text-blue-600" />
        </div>
        
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-bold uppercase tracking-widest shadow-sm">
              <Sparkles className="w-3.5 h-3.5" /> Teacher Console
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-slate-800 tracking-tight">
              Oversee and nurture your <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">assigned learners</span>.
            </h1>
            <p className="text-lg text-slate-500 font-medium">
              Monitor spiritual development and engagement across your active cohort.
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 grid-cols-1 md:grid-cols-3">
        {statCards.map((stat) => (
          <div key={stat.name} className="bg-white border rounded-xl p-8 shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] transition-all duration-300 group">
            <div className="flex justify-between items-start mb-6">
               <div className={`w-12 h-12 rounded-full flex items-center justify-center bg-${stat.color}-100 text-${stat.color}-600 group-hover:scale-110 transition-transform duration-300`}>
                 <stat.icon className="w-6 h-6" />
               </div>
               <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-3 py-1 rounded-full">Stat</span>
            </div>
            <div className="space-y-1">
               <p className="text-4xl font-extrabold tracking-tight tabular-nums text-slate-800">{stat.value}</p>
               <h3 className="text-sm font-bold text-slate-700">{stat.name}</h3>
               <p className="text-xs text-slate-500 font-medium">{stat.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="grid gap-8 lg:grid-cols-3 items-start">
        
        {/* Left Column: Cohort Overview Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
             <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-100 text-blue-600 rounded-full"><Users className="w-6 h-6" /></div>
                <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Learners</h3>
             </div>
             <Link href="/teacher/learners" className="text-xs font-bold text-blue-500 hover:text-blue-700 uppercase tracking-widest flex items-center gap-2 bg-blue-50 px-4 py-2 rounded-full">
                View All <ArrowRight className="w-4 h-4" />
             </Link>
          </div>
          
          <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-[10px] font-bold text-slate-400 uppercase tracking-widest py-5 pl-8">Learner</th>
                    <th className="text-[10px] font-bold text-slate-400 uppercase tracking-widest py-5">Active Pursuit</th>
                    <th className="text-[10px] font-bold text-slate-400 uppercase tracking-widest py-5 text-center">Status</th>
                    <th className="text-right text-[10px] font-bold text-slate-400 uppercase tracking-widest py-5 pr-8">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {learners.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-20 text-center text-slate-400 italic">
                        <div className="flex flex-col items-center justify-center space-y-3">
                          <Users className="w-8 h-8 text-slate-300" />
                          <span>No active assignments detected in your registry.</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    learners.map((learner) => (
                      <tr key={learner.id} className="hover:bg-slate-50 transition-all duration-300 group">
                        <td className="py-5 pl-8">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold shadow-sm">
                              {learner.fullName?.[0] ?? '?'}
                            </div>
                            <div className="space-y-0.5">
                              <span className="font-bold text-slate-800 block">{learner.fullName}</span>
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest tabular-nums">
                                {learner.lastActive ? `Active ${formatDistanceToNow(new Date(learner.lastActive), { addSuffix: true })}` : 'New Learner'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-5 text-slate-600 font-medium text-sm">
                          {learner.currentModule || 'None'}
                        </td>
                        <td className="py-5 text-center">
                          <span className={cn(
                            "text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border",
                            learner.status === 'active' ? "text-emerald-600 bg-emerald-50 border-emerald-200" : "text-amber-600 bg-amber-50 border-amber-200"
                          )}>
                            {learner.status}
                          </span>
                        </td>
                        <td className="py-5 text-right pr-8 align-middle">
                          <div className="flex justify-end items-center h-full mt-1">
                            <Link 
                              href={`/teacher/learners/${learner.id}`}
                              className={cn(
                                "inline-flex items-center justify-center whitespace-nowrap",
                                "h-7 px-2.5 rounded-full text-xs font-bold text-slate-500",
                                "hover:text-blue-600 hover:bg-blue-50 border border-slate-200",
                                "shadow-sm transition-all bg-white"
                              )}
                            >
                               Manage
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Ledger & Utilities */}
        <div className="space-y-6">
          <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
             <div className="flex items-center gap-4">
                <div className="p-3 bg-amber-100 text-amber-600 rounded-full"><Activity className="w-6 h-6" /></div>
                <h3 className="text-xl font-bold text-slate-800 tracking-tight">Recent Activity</h3>
             </div>
          </div>

          <div className="bg-white border rounded-xl p-8 shadow-sm">
            <div className="space-y-8 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin">
              {recentActivity.length === 0 ? (
                <div className="py-12 text-center text-slate-400 italic">
                  <Activity className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                  <p>No activity recorded today.</p>
                </div>
              ) : (
                recentActivity.map((activity) => (
                  <div key={activity.id} className="group flex gap-5 items-start relative">
                    <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 group-hover:bg-blue-50 group-hover:border-blue-200 transition-colors">
                      <Activity className="w-4 h-4 text-slate-400 group-hover:text-blue-500" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex justify-between items-start">
                        <p className="text-sm font-bold text-slate-800 leading-none">{activity.userName}</p>
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{formatDistanceToNow(new Date(activity.time), { addSuffix: true })}</span>
                      </div>
                      <p className="text-xs text-slate-500 font-medium">{activity.action}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
