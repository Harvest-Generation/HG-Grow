import React from 'react'
import { 
  BookOpen, 
  CheckCircle, 
  Clock, 
  ArrowRight,
  Star,
  Sparkles,
  ChevronRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export default async function LearnerDashboard() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-20 text-center border border-white/50 bg-white/30 backdrop-blur-md rounded-[2rem]">
        <p className="text-slate-500 font-medium">Session interrupted: {result.error}</p>
      </div>
    )
  }

  const { progress, completedModules, totalModules, teacher, modules } = result.data

  const continueModule = modules.find(m => m.status === 'in_progress') || modules.find(m => m.status === 'not_started')

  return (
    <div className="space-y-12 md:space-y-20 max-w-5xl mx-auto animate-in fade-in duration-700 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 border-b border-white/40 pb-10">
        <div className="space-y-2 max-w-xl">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
            Welcome Back
          </h2>
          <p className="text-slate-500 text-lg">
            Your discipleship journey continues. Keep up the great momentum!
          </p>
        </div>

      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Mastery Visualization */}
        <div className="lg:col-span-8">
           <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-[2.5rem] p-8 md:p-12 shadow-xl shadow-blue-500/20 relative group overflow-hidden text-white transition-transform duration-300">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 group-hover:scale-110 transition-transform duration-700" />
              <div className="relative z-10 space-y-8">
                 <div className="flex justify-between items-start">
                    <div className="space-y-2">
                       <h3 className="text-2xl font-bold flex items-center gap-3">
                          Current Mastery <Sparkles className="w-5 h-5 text-blue-200" />
                       </h3>
                       <p className="text-blue-100/80 text-sm font-medium">An aggregate representation of your study completion.</p>
                    </div>
                    <div className="text-xs font-bold text-blue-100 uppercase tracking-widest bg-white/10 px-4 py-2 rounded-full backdrop-blur-sm tabular-nums">
                       {completedModules} / {totalModules} Areas
                    </div>
                 </div>

                 <div className="space-y-6">
                    <div className="text-7xl font-extrabold tracking-tighter tabular-nums drop-shadow-sm">
                       {progress}<span className="text-4xl opacity-50 ml-2">%</span>
                    </div>
                    <div className="h-3 bg-white/20 w-full overflow-hidden rounded-full">
                       <div className="h-full bg-white transition-all duration-1000 ease-out rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                 </div>

                 {continueModule && (
                   <div className="pt-4">
                      <Link href={`/learner/modules/${continueModule.id}`}>
                         <Button className="rounded-full h-12 px-8 bg-white text-blue-600 hover:bg-slate-50 text-sm font-bold shadow-lg shadow-black/10 transition-all">
                            {continueModule.status === 'in_progress' ? 'Resume Study' : 'Begin Next Module'} <ArrowRight className="w-4 h-4 ml-2" />
                         </Button>
                      </Link>
                   </div>
                 )}
              </div>
           </div>
        </div>

        {/* Breakdown Sidebar */}
        <div className="lg:col-span-4 h-full">
           <div className="bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2.5rem] p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] h-full flex flex-col justify-center">
              <div className="space-y-2 mb-8">
                 <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Snapshot</h4>
                 <p className="text-sm text-slate-500 font-medium">Your engagement metrics.</p>
              </div>

              <div className="space-y-8">
                 <div className="group flex items-center gap-6">
                    <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                       <CheckCircle className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-800">{completedModules}</p>
                       <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Mastered</span>
                    </div>
                 </div>
                 
                 <div className="group flex items-center gap-6">
                    <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                       <Clock className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-800">{totalModules - completedModules}</p>
                       <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Pending</span>
                    </div>
                 </div>

                 <div className="group flex items-center gap-6">
                    <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                       <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-800">{totalModules}</p>
                       <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total Areas</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Curriculum Grid */}
      <div className="space-y-8">
        <div className="flex items-center gap-4 bg-white/40 p-4 px-6 rounded-3xl border border-white/50 justify-between">
           <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 text-blue-600 rounded-full"><BookOpen className="w-6 h-6" /></div>
              <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Learning Path</h3>
           </div>
           <Link href="/learner/modules" className="text-xs font-bold text-blue-500 hover:text-blue-700 uppercase tracking-widest flex items-center gap-2">
              All Modules <ChevronRight className="w-4 h-4" />
           </Link>
        </div>

        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((module, idx) => (
            <div key={module.id} className="bg-white/70 backdrop-blur-xl border border-white/80 p-8 rounded-[2rem] shadow-sm hover:shadow-md transition-all duration-300 flex flex-col h-full group">
               <div className="flex justify-between items-start mb-8">
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
                    Part { (idx + 1).toString().padStart(2, '0') }
                  </span>
                  {module.status === 'completed' ? (
                    <div className="w-8 h-8 bg-emerald-100 text-emerald-600 flex items-center justify-center rounded-full">
                       <CheckCircle className="w-4 h-4" strokeWidth={3} />
                    </div>
                  ) : module.status === 'in_progress' ? (
                    <div className="w-8 h-8 bg-blue-100 text-blue-600 flex items-center justify-center rounded-full animate-pulse">
                       <Clock className="w-4 h-4" strokeWidth={3} />
                    </div>
                  ) : null}
               </div>

               <div className="space-y-3 mb-8">
                  <h4 className="text-xl font-bold text-slate-800 group-hover:text-blue-600 transition-colors tracking-tight flex items-center gap-2 flex-wrap">
                    {module.module_code && (
                      <span className="text-sm bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-sans tracking-widest">
                        {module.module_code}
                      </span>
                    )}
                    {module.title}
                  </h4>
                  <div className="flex items-center gap-3">
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{module.category || 'Focus'}</span>
                     <div className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest tabular-nums">{module.estimated_minutes} Min</span>
                  </div>
               </div>

               <div className="mt-auto">
                  <Link href={`/learner/modules/${module.id}`} className="block">
                    <Button className={cn(
                       "w-full h-12 rounded-full text-sm font-bold transition-all",
                       module.status === 'completed' 
                        ? "bg-slate-100 text-slate-500 hover:bg-slate-200 shadow-none" 
                        : "bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-500/20"
                    )}>
                      {module.status === 'completed' ? 'Re-examine' : 
                       module.status === 'in_progress' ? 'Resume Study' : 'Begin Module'}
                    </Button>
                  </Link>
               </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
