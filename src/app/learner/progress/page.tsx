import React from 'react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { CheckCircle, Clock, Calendar, BarChart2, Star } from 'lucide-react'
import { format } from 'date-fns'

export default async function LearnerProgressPage() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-8 text-center border border-dashed border-slate-200">
        <p className="text-slate-500">Failed to load progress: {result.error}</p>
      </div>
    )
  }

  const { progress, completedModules, totalModules, teacher, modules } = result.data
  const completedList = modules.filter(m => m.status === 'completed')
  const inProgressList = modules.filter(m => m.status === 'in_progress')

  return (
    <div className="space-y-10 pb-12">
      <div className="border-b border-slate-200/60 pb-6">
        <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">Your Progress</h2>
        <p className="text-slate-500 text-sm mt-2">A detailed view of your Bible study journey and accomplishments.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white border border-slate-200/60 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider">Overall</h3>
            <BarChart2 className="w-4 h-4 text-slate-400" strokeWidth={1.5} />
          </div>
          <div className="text-3xl font-serif text-slate-900 tracking-tight">{progress}%</div>
          <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest">Journey Completion</p>
        </div>
        
        <div className="bg-white border border-slate-200/60 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider">Completed</h3>
            <CheckCircle className="w-4 h-4 text-emerald-500" strokeWidth={1.5} />
          </div>
          <div className="text-3xl font-serif text-slate-900 tracking-tight">{completedModules}</div>
          <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest">Modules Finished</p>
        </div>

        <div className="bg-white border border-slate-200/60 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active</h3>
            <Clock className="w-4 h-4 text-slate-400" strokeWidth={1.5} />
          </div>
          <div className="text-3xl font-serif text-slate-900 tracking-tight">{inProgressList.length}</div>
          <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest">In Progress</p>
        </div>

        <div className="bg-white border border-slate-200/60 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider">Teacher</h3>
            <Star className="w-4 h-4 text-amber-500" strokeWidth={1.5} />
          </div>
          <div className="text-lg font-serif text-slate-900 tracking-tight truncate">{teacher?.fullName || 'Unassigned'}</div>
          <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest">Guidance</p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-6">
          <h3 className="text-lg font-serif font-medium text-slate-900 border-b border-slate-100 pb-2">Recently Completed</h3>
          <div className="space-y-4">
            {completedList.length === 0 ? (
              <p className="text-slate-400 text-sm italic py-4">No modules completed yet. Keep going!</p>
            ) : (
              completedList.sort((a, b) => {
                if (!a.completed_at || !b.completed_at) return 0
                return new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime()
              }).map(module => (
                <div key={module.id} className="bg-white border border-slate-200/60 p-4 flex justify-between items-center group hover:border-slate-400 transition-colors">
                  <div>
                    <h4 className="font-serif font-medium text-slate-900 text-sm">{module.title}</h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                      <Calendar className="w-3 h-3" /> 
                      {module.completed_at ? format(new Date(module.completed_at), 'd MMM yyyy') : 'Recently'}
                    </p>
                  </div>
                  <div className="text-emerald-500">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="text-lg font-serif font-medium text-slate-900 border-b border-slate-100 pb-2">Ongoing Learning</h3>
          <div className="space-y-4">
            {inProgressList.length === 0 ? (
              <p className="text-slate-400 text-sm italic py-4">No modules currently in progress.</p>
            ) : (
              inProgressList.map(module => (
                <div key={module.id} className="bg-white border border-slate-200/60 p-4 space-y-3 hover:border-slate-400 transition-colors">
                  <div className="flex justify-between items-start">
                    <h4 className="font-serif font-medium text-slate-900 text-sm">{module.title}</h4>
                    <Clock className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="h-1 bg-slate-100 w-full overflow-hidden">
                    <div className="h-full bg-slate-900 w-1/2 animate-pulse" />
                  </div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">
                    Started {module.started_at ? format(new Date(module.started_at), 'MMM d') : 'Recently'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
