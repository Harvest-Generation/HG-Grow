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
    <div className="space-y-12 max-w-5xl mx-auto pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/40 pb-10">
        <div className="space-y-2">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">Your Study Wrapped</h2>
          <p className="text-slate-500 text-lg max-w-lg">A visual celebration of your discipleship journey and spiritual growth this year.</p>
        </div>
      </div>

      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
        <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-[2rem] p-8 shadow-xl shadow-blue-500/20 relative group overflow-hidden text-white transition-transform duration-300">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 group-hover:scale-105 transition-transform duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between opacity-80">
              <h3 className="text-xs font-bold uppercase tracking-widest leading-none">Mastery Score</h3>
              <Trophy className="w-5 h-5 text-amber-300" strokeWidth={2} />
            </div>
            <div className="text-6xl font-extrabold tracking-tighter tabular-nums drop-shadow-sm">{progress}%</div>
            <p className="text-xs font-medium opacity-90">Total Journey Completion</p>
          </div>
        </div>
        
        <div className="bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2rem] p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative group overflow-hidden transition-transform duration-300">
          <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-100/50 rounded-full blur-xl -mr-5 -mt-5 group-hover:scale-105 transition-transform duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none">Finished</h3>
              <CheckCircle className="w-5 h-5 text-emerald-500" strokeWidth={2} />
            </div>
            <div className="text-5xl font-extrabold text-slate-800 tracking-tighter tabular-nums">{completedModules}</div>
            <p className="text-xs text-slate-500 font-medium">Modules Accomplished</p>
          </div>
        </div>

        <div className="bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2rem] p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative group overflow-hidden transition-transform duration-300">
          <div className="absolute top-0 right-0 w-20 h-20 bg-blue-100/50 rounded-full blur-xl -mr-5 -mt-5 group-hover:scale-105 transition-transform duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none">Active Focus</h3>
              <Clock className="w-5 h-5 text-blue-500" strokeWidth={2} />
            </div>
            <div className="text-5xl font-extrabold text-slate-800 tracking-tighter tabular-nums">{inProgressList.length}</div>
            <p className="text-xs text-slate-500 font-medium">Currently Pursuing</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-[2rem] p-8 shadow-xl shadow-slate-900/20 relative group overflow-hidden text-white transition-transform duration-300">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full blur-2xl -mr-10 -mt-10 group-hover:scale-105 transition-transform duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between opacity-80">
              <h3 className="text-xs font-bold uppercase tracking-widest leading-none">Your Mentor</h3>
              <Star className="w-5 h-5 fill-current text-indigo-300" strokeWidth={2} />
            </div>
            <div className="text-xl font-bold truncate tracking-tight pt-2 leading-tight">
               {teacher?.fullName || 'Awaiting Selection'}
            </div>
            <p className="text-xs opacity-70 font-medium">Direct Guidance</p>
          </div>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-6">
          <div className="flex items-center gap-4 bg-white/40 p-4 rounded-3xl border border-white/50">
             <div className="p-3 bg-blue-100 text-blue-600 rounded-full"><Trophy className="w-6 h-6" /></div>
             <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Completed Trophies</h3>
          </div>
          <div className="space-y-4">
            {completedList.length === 0 ? (
              <div className="p-12 text-center border border-white/50 bg-white/30 backdrop-blur-md rounded-3xl">
                 <p className="text-slate-500 font-medium">Your completed study trophies will be showcased here.</p>
              </div>
            ) : (
              completedList.sort((a, b) => {
                if (!a.completed_at || !b.completed_at) return 0
                return new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime()
              }).map(module => (
                <div key={module.id} className="group flex items-center justify-between p-6 bg-white/70 backdrop-blur-md border border-white/80 rounded-[2rem] shadow-sm hover:shadow-md transition-all duration-300">
                  <div className="space-y-1 flex-1 pr-4">
                    <h4 className="font-bold text-slate-900 text-lg group-hover:text-blue-600 transition-colors">{module.title}</h4>
                    <div className="flex items-center gap-4">
                       <p className="text-xs text-slate-500 flex items-center gap-1.5 font-semibold">
                         <Calendar className="w-4 h-4" /> 
                         {module.completed_at ? format(new Date(module.completed_at), 'd MMM yyyy') : 'Recent'}
                       </p>
                       <Link href={`/learner/modules/${module.id}`} className="text-xs font-bold text-blue-500 hover:text-blue-700 transition-colors">
                          Review
                       </Link>
                    </div>
                  </div>
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-600 flex items-center justify-center rounded-full shadow-inner group-hover:scale-105 transition-transform">
                    <CheckCircle className="w-7 h-7" strokeWidth={2.5} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-4 bg-white/40 p-4 rounded-3xl border border-white/50">
             <div className="p-3 bg-blue-100 text-blue-600 rounded-full"><Clock className="w-6 h-6" /></div>
             <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Active Journeys</h3>
          </div>
          <div className="space-y-4">
            {inProgressList.length === 0 ? (
              <div className="p-12 text-center border border-white/50 bg-white/30 backdrop-blur-md rounded-3xl flex flex-col items-center gap-4">
                 <p className="text-slate-500 font-medium">You aren't currently studying any modules.</p>
                 <Link href="/learner/modules">
                    <Button className="rounded-full px-8 shadow-sm">
                       Browse Curriculum
                    </Button>
                 </Link>
              </div>
            ) : (
              inProgressList.map(module => (
                <div key={module.id} className="bg-white/70 backdrop-blur-md border border-white/80 p-8 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative group hover:shadow-lg transition-all duration-300">
                  <div className="flex justify-between items-start mb-6">
                    <div className="space-y-1">
                       <h4 className="font-bold text-slate-900 text-2xl tracking-tight">{module.title}</h4>
                       <p className="text-xs font-semibold text-blue-500 uppercase tracking-widest">In Progress</p>
                    </div>
                  </div>
                  
                  <div className="h-2 bg-slate-100 w-full overflow-hidden mb-8 rounded-full">
                    <div className="h-full bg-blue-500 w-1/2 rounded-full animate-[progress_3s_ease-in-out_infinite]" />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500 font-medium">
                      Started {module.started_at ? format(new Date(module.started_at), 'MMM d') : 'Recently'}
                    </p>
                    <Link href={`/learner/modules/${module.id}`}>
                       <Button className="h-10 px-6 rounded-full shadow-md shadow-blue-500/20 text-sm font-bold">
                          Resume <ArrowRight className="w-4 h-4 ml-2" />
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
