import React from 'react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { CheckCircle, Clock, Calendar, BarChart2, Star, Trophy, ArrowRight, UserPlus } from 'lucide-react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default async function LearnerProgressPage() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-12 text-center border border-dashed border-slate-200 bg-slate-50/20">
        <p className="text-slate-400 font-serif italic text-sm">Progress logs currently unavailable: {result.error}</p>
      </div>
    )
  }

  const { progress, completedModules, totalModules, teacher, modules } = result.data
  const completedList = modules.filter(m => m.status === 'completed')
  const inProgressList = modules.filter(m => m.status === 'in_progress')

  return (
    <div className="space-y-16 max-w-6xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 border-b border-slate-100 pb-10">
        <div className="space-y-1">
          <h2 className="text-5xl font-serif font-medium tracking-tighter text-slate-900 leading-none">Spiritual Growth</h2>
          <p className="text-slate-400 text-lg font-serif italic mt-3">A living chronicle of your journey and dedicated focus.</p>
        </div>
        <div className="hidden lg:flex items-center gap-4 text-slate-300">
           <div className="h-px w-24 bg-slate-100" />
           <span className="text-[10px] font-bold uppercase tracking-[0.3em]">Chronicle v1.0</span>
        </div>
      </div>

      <div className="grid gap-6 grid-cols-2 lg:grid-cols-4">
        <div className="bg-white border border-slate-100 p-8 shadow-bespoke relative group overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-slate-50 rounded-full -mr-10 -mt-10 group-hover:scale-110 transition-transform duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-none">Mastery</h3>
              <Trophy className="w-4 h-4 text-amber-500" strokeWidth={1.5} />
            </div>
            <div className="text-5xl font-serif text-slate-900 tracking-tighter tabular-nums">{progress}%</div>
            <p className="text-[10px] text-slate-400 font-medium italic">Journey Completion</p>
          </div>
        </div>
        
        <div className="bg-white border border-slate-100 p-8 shadow-bespoke relative group overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-50 rounded-full -mr-10 -mt-10 group-hover:scale-110 transition-transform duration-700 opacity-50" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-none">Finished</h3>
              <CheckCircle className="w-4 h-4 text-emerald-500" strokeWidth={1.5} />
            </div>
            <div className="text-5xl font-serif text-slate-900 tracking-tighter tabular-nums">{completedModules}</div>
            <p className="text-[10px] text-slate-400 font-medium italic">Modules Accomplished</p>
          </div>
        </div>

        <div className="bg-white border border-slate-100 p-8 shadow-bespoke relative group overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-indigo-50 rounded-full -mr-10 -mt-10 group-hover:scale-110 transition-transform duration-700 opacity-50" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-none">Active</h3>
              <Clock className="w-4 h-4 text-indigo-500" strokeWidth={1.5} />
            </div>
            <div className="text-5xl font-serif text-slate-900 tracking-tighter tabular-nums">{inProgressList.length}</div>
            <p className="text-[10px] text-slate-400 font-medium italic">Currently Pursuing</p>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-900 p-8 shadow-bespoke relative group overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-white/5 rounded-full -mr-10 -mt-10 group-hover:scale-110 transition-transform duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between text-white/40">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] leading-none">Mentor</h3>
              <Star className="w-4 h-4 fill-current" strokeWidth={1.5} />
            </div>
            <div className="text-[16px] font-serif font-medium text-white truncate tracking-tight pt-2 leading-tight">
               {teacher?.fullName || 'Awaiting Selection'}
            </div>
            <p className="text-[10px] text-white/30 font-medium italic">Direct Guidance</p>
          </div>
        </div>
      </div>

      <div className="grid gap-16 lg:grid-cols-2">
        <div className="space-y-10">
          <div className="flex items-center gap-6">
             <h3 className="text-2xl font-serif font-medium text-slate-900 tracking-tight">Completed Works</h3>
             <div className="h-px bg-slate-100 flex-1" />
          </div>
          <div className="space-y-6">
            {completedList.length === 0 ? (
              <div className="p-16 text-center border border-dashed border-slate-100 bg-slate-50/10">
                 <p className="text-slate-400 text-sm font-serif italic">Your completed study areas will be archived here for reference.</p>
              </div>
            ) : (
              completedList.sort((a, b) => {
                if (!a.completed_at || !b.completed_at) return 0
                return new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime()
              }).map(module => (
                <div key={module.id} className="group flex items-center justify-between p-1 border-b border-slate-50 pb-8 last:border-0 hover:border-slate-200 transition-all">
                  <div className="space-y-2 flex-1 pr-8">
                    <div className="flex items-center gap-3">
                       <span className="text-[9px] font-bold uppercase tracking-widest text-slate-300">v{module.version || 1}</span>
                       <h4 className="font-serif font-medium text-slate-900 text-xl group-hover:text-indigo-600 transition-colors">{module.title}</h4>
                    </div>
                    <div className="flex items-center gap-4">
                       <p className="text-[10px] text-slate-400 flex items-center gap-1.5 font-bold uppercase tracking-widest">
                         <Calendar className="w-3.5 h-3.5" /> 
                         {module.completed_at ? format(new Date(module.completed_at), 'd MMM yyyy') : 'Recent'}
                       </p>
                       <Link href={`/learner/modules/${module.id}`} className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest hover:text-indigo-700 transition-colors">
                          [ Re-examine Material ]
                       </Link>
                    </div>
                  </div>
                  <div className="w-12 h-12 bg-emerald-50 text-emerald-500 flex items-center justify-center rounded-full shadow-sm group-hover:scale-105 transition-transform">
                    <CheckCircle className="w-5 h-5" strokeWidth={3} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-10">
          <div className="flex items-center gap-6">
             <h3 className="text-2xl font-serif font-medium text-slate-900 tracking-tight">Current Pursuits</h3>
             <div className="h-px bg-slate-100 flex-1" />
          </div>
          <div className="space-y-8">
            {inProgressList.length === 0 ? (
              <div className="p-16 text-center border border-dashed border-slate-100 bg-slate-50/10 flex flex-col items-center gap-4">
                 <p className="text-slate-400 text-sm font-serif italic">No study areas are currently being pursued.</p>
                 <Link href="/learner/modules">
                    <Button variant="ghost" className="h-10 px-6 rounded-none text-xs font-bold uppercase tracking-widest border border-slate-100 hover:bg-slate-900 hover:text-white">
                       Browse Curriculum
                    </Button>
                 </Link>
              </div>
            ) : (
              inProgressList.map(module => (
                <div key={module.id} className="bg-white border border-slate-100 p-10 shadow-bespoke relative group hover:border-slate-300 transition-all duration-500">
                  <div className="flex justify-between items-start mb-8">
                    <div className="space-y-2">
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-none">In Pursuit</p>
                       <h4 className="font-serif font-medium text-slate-900 text-2xl leading-none tracking-tight">{module.title}</h4>
                    </div>
                    <div className="w-10 h-10 bg-slate-900 text-white flex items-center justify-center rounded-sm animate-pulse">
                       <Clock className="w-5 h-5" strokeWidth={2.5} />
                    </div>
                  </div>
                  
                  <div className="h-0.5 bg-slate-50 w-full overflow-hidden mb-6">
                    <div className="h-full bg-slate-900 w-1/2 animate-[progress_2s_ease-in-out_infinite]" />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest italic">
                      Engaged since {module.started_at ? format(new Date(module.started_at), 'MMM d') : 'Recent'}
                    </p>
                    <Link href={`/learner/modules/${module.id}`}>
                       <Button className="h-9 px-6 rounded-none bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold uppercase tracking-widest shadow-bespoke">
                          Resume Study <ArrowRight className="w-3.5 h-3.5 ml-2" />
                       </Button>
                    </Link>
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
