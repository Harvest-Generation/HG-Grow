import React from 'react'
import { 
  BookOpen, 
  CheckCircle, 
  Clock, 
  ArrowRight,
  FileText,
  Download,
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
      <div className="p-20 text-center border border-slate-100 bg-slate-50/20">
        <p className="text-slate-300 font-serif italic text-sm">Session interrupted: {result.error}</p>
      </div>
    )
  }

  const { progress, completedModules, totalModules, teacher, modules } = result.data

  const continueModule = modules.find(m => m.status === 'in_progress') || modules.find(m => m.status === 'not_started')

  return (
    <div className="space-y-32 max-w-5xl mx-auto">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-xl">
          <h2 className="text-6xl font-serif leading-[0.9] tracking-tighter">
            Your <br />
            <span className="italic opacity-60 pl-12">Progression</span>
          </h2>
          <p className="text-muted-foreground text-sm font-serif italic pl-1">
            Reflecting your dedicated journey through the Harvest Generation study curriculum.
          </p>
        </div>
        <div className="bg-white border border-slate-100 p-6 flex items-center gap-5 shadow-minimal">
          <div className="w-12 h-12 bg-slate-900 flex items-center justify-center text-white">
            <Star className="w-5 h-5 opacity-60" />
          </div>
          <div>
            <p className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.3em] leading-none mb-2">Mentor Assigned</p>
            <p className="text-base font-serif font-medium text-primary leading-none italic">{teacher?.fullName ?? 'Directing Soon'}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-16 lg:grid-cols-12 items-start">
        {/* Mastery Visualization */}
        <div className="lg:col-span-8 space-y-12">
           <div className="relative group">
              <div className="absolute inset-0 bg-slate-50 translate-x-3 translate-y-3 -z-10 transition-transform duration-500 group-hover:translate-x-4 group-hover:translate-y-4" />
              <div className="bg-white border border-slate-100 p-12 md:p-16 space-y-16">
                 <div className="flex justify-between items-start">
                    <div className="space-y-3">
                       <h3 className="text-2xl font-serif tracking-tight flex items-center gap-3">
                          Current Mastery
                          <Sparkles className="w-4 h-4 text-primary opacity-20" />
                       </h3>
                       <p className="text-xs text-muted-foreground font-serif italic max-w-xs">An aggregate representation of your study completion.</p>
                    </div>
                    <div className="text-[10px] font-bold text-slate-300 uppercase tracking-widest border border-slate-50 px-3 py-1.5 tabular-nums">
                       {completedModules} / {totalModules} Areas
                    </div>
                 </div>

                 <div className="space-y-8">
                    <div className="text-8xl font-serif tracking-tighter tabular-nums leading-none">
                       {progress}<span className="text-4xl opacity-20 ml-1">%</span>
                    </div>
                    <div className="h-0.5 bg-slate-50 w-full overflow-hidden">
                       <div className="h-full bg-primary transition-all duration-1000 ease-out" style={{ width: `${progress}%` }} />
                    </div>
                 </div>

                 {continueModule && (
                   <div className="pt-4">
                      <Link href={`/learner/modules/${continueModule.id}`}>
                         <Button className="rounded-none h-14 px-10 bg-primary hover:opacity-90 text-primary-foreground text-xs font-bold uppercase tracking-[0.2em] transition-all shadow-premium hover:-translate-y-1">
                            {continueModule.status === 'in_progress' ? 'Resume Study' : 'Begin Next Module'} <ArrowRight className="w-4 h-4 ml-4" />
                         </Button>
                      </Link>
                   </div>
                 )}
              </div>
           </div>
        </div>

        {/* Breakdown Sidebar */}
        <div className="lg:col-span-4 space-y-12 lg:pt-8">
           <div className="space-y-8 border-l border-slate-100 pl-10">
              <div className="space-y-1">
                 <h4 className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Snapshot</h4>
                 <p className="text-xs text-muted-foreground font-serif italic">Your engagement metrics at a glance.</p>
              </div>

              <div className="space-y-10">
                 <div className="group">
                    <p className="text-3xl font-serif tabular-nums tracking-tight">{completedModules}</p>
                    <div className="flex items-center gap-2 mt-1">
                       <div className="w-1 h-1 rounded-full bg-emerald-400" />
                       <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Mastered</span>
                    </div>
                 </div>
                 <div className="group">
                    <p className="text-3xl font-serif tabular-nums tracking-tight">{totalModules - completedModules}</p>
                    <div className="flex items-center gap-2 mt-1">
                       <div className="w-1 h-1 rounded-full bg-amber-400" />
                       <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Pending focus</span>
                    </div>
                 </div>
                 <div className="group">
                    <p className="text-3xl font-serif tabular-nums tracking-tight">{totalModules}</p>
                    <div className="flex items-center gap-2 mt-1">
                       <div className="w-1 h-1 rounded-full bg-slate-200" />
                       <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Curriculum Total</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Curriculum Grid */}
      <div className="space-y-16">
        <div className="border-b border-slate-100 pb-8 flex items-end justify-between">
          <h3 className="text-4xl font-serif tracking-tight italic opacity-60">Learning Path</h3>
          <Link href="/learner/modules" className="text-[10px] font-bold uppercase tracking-widest hover:underline flex items-center gap-2">
             All Modules <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid gap-px bg-slate-100 border border-slate-100 shadow-minimal md:grid-cols-2 lg:grid-cols-4">
          {modules.map((module, idx) => (
            <div key={module.id} className="bg-white p-10 flex flex-col h-full group hover:bg-slate-50 transition-colors duration-500">
               <div className="flex justify-between items-start mb-12">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-slate-300">
                    M-{ (idx + 1).toString().padStart(2, '0') }
                  </span>
                  {module.status === 'completed' ? (
                    <div className="w-5 h-5 bg-slate-900 text-white flex items-center justify-center rounded-sm">
                       <CheckCircle className="w-3 h-3" strokeWidth={3} />
                    </div>
                  ) : module.status === 'in_progress' ? (
                    <div className="w-5 h-5 bg-slate-100 text-primary flex items-center justify-center rounded-sm border border-slate-200">
                       <Clock className="w-3 h-3" strokeWidth={3} />
                    </div>
                  ) : null}
               </div>

               <div className="space-y-4 mb-12">
                  <h4 className="text-xl font-serif font-medium leading-none group-hover:text-primary transition-colors tracking-tight italic">
                    {module.title}
                  </h4>
                  <div className="flex items-center gap-3">
                     <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{module.category || 'Focus'}</span>
                     <div className="w-1 h-1 rounded-full bg-slate-100" />
                     <span className="text-[9px] font-bold text-slate-300 uppercase tracking-widest tabular-nums">{module.estimated_minutes}M</span>
                  </div>
               </div>

               <div className="mt-auto">
                  <Link href={`/learner/modules/${module.id}`} className="block">
                    <Button variant="ghost" className={cn(
                       "w-full h-10 rounded-none text-[10px] font-bold uppercase tracking-[0.2em] transition-all border border-transparent",
                       module.status === 'completed' 
                        ? "text-slate-300 hover:text-primary hover:border-slate-100" 
                        : "bg-slate-50 text-primary hover:bg-slate-900 hover:text-white"
                    )}>
                      {module.status === 'completed' ? 'Re-examine' : 
                       module.status === 'in_progress' ? 'Resume' : 'Begin'}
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
