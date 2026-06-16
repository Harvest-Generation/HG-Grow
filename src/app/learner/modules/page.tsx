import React from 'react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { BookOpen, Clock, CheckCircle, ArrowRight, Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

export default async function LearnerModulesPage() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-12 text-center border bg-white rounded-xl">
        <p className="text-slate-500 font-medium">Failed to retrieve curriculum: {result.error}</p>
      </div>
    )
  }

  const { modules } = result.data

  return (
    <div className="space-y-8 md:space-y-12 max-w-5xl mx-auto animate-in fade-in duration-700 pb-20">
      <div className="border-b pb-10">
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">Study Curriculum</h2>
        <p className="text-slate-500 text-lg mt-2">Explore the foundations and depth of our shared faith.</p>
      </div>

      <div className="bg-white border shadow-sm rounded-xl overflow-hidden">
        <Accordion className="w-full">
          {modules.map((curriculum, idx) => (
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
                <div className="grid gap-6 grid-cols-1 md:grid-cols-2 pt-4">
                  {(curriculum.lessons || []).map((lesson, lIdx) => (
                    <div key={lesson.id} className="bg-slate-50 border border-slate-100 p-6 rounded-[1.5rem] hover:shadow-md transition-all flex flex-col justify-between">
                      <div className="mb-6 space-y-3">
                        <div className="flex justify-between items-start">
                           <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-white px-2.5 py-1 border border-slate-100 rounded-full">
                             Module {lIdx + 1}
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
                      No modules published in this track yet.
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </div>
  )
}
