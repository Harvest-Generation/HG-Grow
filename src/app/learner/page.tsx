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
import { InAppQrScanner } from '@/components/learners/InAppQrScanner'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

export default async function LearnerDashboard() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-20 text-center border bg-white rounded-xl">
        <p className="text-slate-500 font-medium">Session interrupted: {result.error}</p>
      </div>
    )
  }

  const { progress, completedModules, totalModules, teacher, modules } = result.data

  // Find the first module with an in-progress or not_started lesson
  let continueLesson = null
  for (const curr of modules) {
    if (curr.lessons) {
      continueLesson = curr.lessons.find(l => l.status === 'in_progress')
      if (continueLesson) break
    }
  }
  if (!continueLesson) {
    for (const curr of modules) {
      if (curr.lessons) {
        continueLesson = curr.lessons.find(l => l.status === 'not_started')
        if (continueLesson) break
      }
    }
  }

  return (
    <div className="space-y-12 md:space-y-20 animate-in fade-in duration-700 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 border-b pb-10">
        <div className="space-y-4 max-w-xl w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-start sm:justify-between gap-4 w-full">
            <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
              Welcome Back
            </h2>
            <InAppQrScanner />
          </div>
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

                 {continueLesson && (
                   <div className="pt-4">
                      <Link href={`/learner/modules/${continueLesson.id}`}>
                         <Button className="rounded-full h-12 px-8 bg-white text-blue-600 hover:bg-slate-50 text-sm font-bold shadow-lg shadow-black/10 transition-all">
                            {continueLesson.status === 'in_progress' ? 'Resume Study' : 'Begin Next Lesson'} <ArrowRight className="w-4 h-4 ml-2" />
                         </Button>
                      </Link>
                   </div>
                 )}
              </div>
           </div>
        </div>

        {/* Breakdown Sidebar */}
        <div className="lg:col-span-4 h-full">
           <div className="glass-panel rounded-2xl p-8 shadow-sm h-full flex flex-col justify-center hover:shadow-bespoke transition-all duration-300">
              <div className="space-y-2 mb-8">
                 <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Snapshot</h4>
                 <p className="text-sm text-slate-500 font-medium">Your engagement metrics.</p>
              </div>

              <div className="space-y-8">
                 <div className="group flex items-center gap-6">
                    <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700">
                       <CheckCircle className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-800">{completedModules}</p>
                       <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Completed</span>
                    </div>
                 </div>
                 
                 <div className="group flex items-center gap-6">
                    <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center text-amber-700">
                       <Clock className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-800">{totalModules - completedModules}</p>
                       <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Pending</span>
                    </div>
                 </div>

                 <div className="group flex items-center gap-6">
                    <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                       <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-800">{totalModules}</p>
                       <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Total Areas</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Curriculum Grid */}
      <div className="space-y-8">
        <div className="flex items-center gap-4 bg-slate-50 p-4 px-6 rounded-3xl border justify-between">
           <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 text-blue-600 rounded-full"><BookOpen className="w-6 h-6" /></div>
              <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Learning Path</h3>
           </div>
           <Link href="/learner/modules" className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-widest flex items-center gap-2">
              All Tracks <ChevronRight className="w-4 h-4" />
           </Link>
        </div>

        <div className="glass-panel shadow-sm rounded-2xl overflow-hidden">
          <Accordion className="w-full">
            {modules.slice(0, 3).map((curriculum, idx) => (
              <AccordionItem value={curriculum.id} key={curriculum.id} className="border-b border-slate-100 last:border-0 px-8">
                <AccordionTrigger className="hover:no-underline py-8 group">
                  <div className="flex flex-col text-left space-y-2">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                        {curriculum.category || 'Foundations'}
                      </span>
                      <div className="text-xs font-bold text-slate-500 uppercase tracking-widest leading-none">Track {idx + 1}</div>
                    </div>
                    <h4 className="text-2xl font-bold text-slate-800 leading-snug group-hover:text-blue-600 transition-colors tracking-tight flex items-center gap-2 flex-wrap">
                      {curriculum.module_code && (
                        <span className="text-sm bg-slate-100 text-slate-500 px-2.5 py-1 rounded-md font-sans tracking-widest">
                          {curriculum.module_code}
                        </span>
                      )}
                      {curriculum.title}
                    </h4>
                    <p className="text-slate-500 text-sm font-medium line-clamp-2 leading-relaxed">
                      {curriculum.description || 'No description provided for this study area.'}
                    </p>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-8">
                  <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 pt-4">
                    {(curriculum.lessons || []).map((lesson, lIdx) => (
                      <div key={lesson.id} className="bg-white border border-slate-100 p-6 rounded-[1.5rem] hover:shadow-bespoke hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group">
                        <div className="mb-6 space-y-3">
                          <div className="flex justify-between items-start">
                             <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-white px-2.5 py-1 border border-slate-100 rounded-full">
                               Lesson {lIdx + 1}
                             </span>
                             {lesson.status === 'completed' ? (
                              <div className="w-6 h-6 bg-emerald-100 flex items-center justify-center text-emerald-700 rounded-full shadow-inner">
                                 <CheckCircle className="w-3 h-3" strokeWidth={3} />
                              </div>
                             ) : lesson.status === 'in_progress' ? (
                              <div className="w-6 h-6 bg-blue-100 flex items-center justify-center text-blue-600 rounded-full animate-pulse">
                                 <Clock className="w-3 h-3" strokeWidth={3} />
                              </div>
                             ) : null}
                          </div>
                          <h5 className="font-bold text-slate-800 text-lg leading-tight tracking-tight">
                             {lesson.module_code && <span className="mr-2 text-slate-500 text-xs font-sans bg-slate-200/50 px-1.5 py-0.5 rounded">{lesson.module_code}</span>}
                             {lesson.title}
                          </h5>
                          <p className="text-xs text-slate-500 font-medium line-clamp-2">{lesson.description}</p>
                        </div>
                        <Link href={`/learner/modules/${lesson.id}`} className="block mt-auto">
                          <Button 
                            className={cn(
                              "w-full h-10 rounded-xl text-xs font-bold transition-all shadow-sm",
                              lesson.status === 'completed' 
                                ? "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100" 
                                : "bg-blue-600 hover:bg-blue-700 text-white"
                            )}
                          >
                            {lesson.status === 'completed' ? 'Re-examine' : 
                             lesson.status === 'in_progress' ? 'Resume Study' : 'Begin Study'}
                          </Button>
                        </Link>
                      </div>
                    ))}
                    {(!curriculum.lessons || curriculum.lessons.length === 0) && (
                      <div className="col-span-full py-10 text-center text-slate-500 font-serif italic text-sm border border-dashed border-slate-200 rounded-[1.5rem]">
                        No lessons published in this curriculum yet.
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </div>
  )
}
