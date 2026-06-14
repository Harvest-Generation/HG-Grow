import React from 'react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { BookOpen, Clock, CheckCircle, ArrowRight, Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export default async function LearnerModulesPage() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-12 text-center border border-white/50 bg-white/30 backdrop-blur-md rounded-[2rem]">
        <p className="text-slate-500 font-medium">Failed to retrieve curriculum: {result.error}</p>
      </div>
    )
  }

  const { modules } = result.data

  return (
    <div className="space-y-8 md:space-y-12 max-w-5xl mx-auto animate-in fade-in duration-700 pb-20">
      <div className="border-b border-white/40 pb-10">
        <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">Study Curriculum</h2>
        <p className="text-slate-500 text-lg mt-2">Explore the foundations and depth of our shared faith.</p>
      </div>

      <div className="grid gap-6 md:gap-8 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((module, idx) => (
          <div key={module.id} className="bg-white/70 backdrop-blur-xl border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-lg rounded-[2.5rem] transition-all duration-300 flex flex-col h-full group overflow-hidden">
            <div className="p-8 flex-1 flex flex-col space-y-6">
              <div className="flex justify-between items-start">
                <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-blue-600 bg-blue-50 px-4 py-1.5 rounded-full border border-blue-100">
                  {module.category || 'Foundations'}
                </span>
                {module.status === 'completed' ? (
                  <div className="w-8 h-8 bg-emerald-100 flex items-center justify-center text-emerald-600 rounded-full shadow-inner">
                     <CheckCircle className="w-4 h-4" strokeWidth={3} />
                  </div>
                ) : module.status === 'in_progress' ? (
                  <div className="w-8 h-8 bg-blue-100 flex items-center justify-center text-blue-600 rounded-full animate-pulse">
                     <Clock className="w-4 h-4" strokeWidth={3} />
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none">Module {idx + 1}</div>
                <h4 className="text-2xl font-bold text-slate-800 leading-snug group-hover:text-blue-600 transition-colors tracking-tight flex items-center gap-2 flex-wrap">
                  {module.module_code && (
                    <span className="text-sm bg-slate-100 text-slate-500 px-2.5 py-1 rounded-md font-sans tracking-widest">
                      {module.module_code}
                    </span>
                  )}
                  {module.title}
                </h4>
              </div>

              <p className="text-slate-500 text-sm font-medium line-clamp-3 leading-relaxed">
                {module.description || 'No description provided for this study area.'}
              </p>

              {module.estimated_minutes && (
                <div className="flex items-center gap-2 bg-white/50 w-fit px-3 py-1.5 rounded-full border border-white">
                  <Clock className="w-4 h-4 text-slate-400" strokeWidth={2} /> 
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{module.estimated_minutes} Minutes</span>
                </div>
              )}
            </div>

            <div className="p-8 pt-0 mt-auto">
              <Link href={`/learner/modules/${module.id}`} className="block">
                <Button 
                  className={cn(
                    "w-full h-12 rounded-full text-sm font-bold transition-all shadow-md",
                    module.status === 'completed' 
                      ? "bg-slate-100 text-slate-500 hover:bg-slate-200 shadow-none" 
                      : "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20"
                  )}
                >
                  {module.status === 'completed' ? 'Re-examine' : 
                   module.status === 'in_progress' ? 'Resume Study' : 'Begin Study'}
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
