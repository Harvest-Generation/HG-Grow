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
      <div className="p-12 text-center border border-dashed border-slate-200 bg-slate-50/20">
        <p className="text-slate-400 font-serif italic text-sm">Failed to retrieve curriculum: {result.error}</p>
      </div>
    )
  }

  const { modules } = result.data

  return (
    <div className="space-y-12 max-w-5xl mx-auto">
      <div className="border-b border-slate-100 pb-10">
        <h2 className="text-4xl font-serif font-medium tracking-tight text-slate-900">Study Curriculum</h2>
        <p className="text-slate-400 text-lg font-serif italic mt-2">Explore the foundations and depth of our shared faith.</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((module, idx) => (
          <div key={module.id} className="bg-white border border-slate-100 shadow-bespoke hover:border-slate-300 transition-all duration-500 flex flex-col h-full group">
            <div className="p-8 flex-1 flex flex-col space-y-6">
              <div className="flex justify-between items-start">
                <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400 bg-slate-50 px-2.5 py-1 border border-slate-100">
                  {module.category || 'Foundations'}
                </span>
                {module.status === 'completed' && (
                  <div className="w-6 h-6 bg-emerald-50 flex items-center justify-center text-emerald-500 rounded-full">
                     <CheckCircle className="w-3.5 h-3.5" strokeWidth={3} />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-bold text-slate-300 uppercase tracking-widest leading-none">Module {idx + 1}</div>
                <h4 className="text-xl font-serif font-medium text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors">
                  {module.title}
                </h4>
              </div>

              <p className="text-slate-500 text-sm font-serif italic line-clamp-3 leading-relaxed">
                {module.description || 'No description provided for this study area.'}
              </p>

              {module.estimated_minutes && (
                <div className="flex items-center gap-2 bg-slate-50 w-fit px-2.5 py-1 border border-slate-100">
                  <Clock className="w-3.5 h-3.5 text-slate-400" strokeWidth={2} /> 
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">{module.estimated_minutes} Minutes</span>
                </div>
              )}
            </div>

            <div className="p-8 pt-0 mt-auto">
              <Link href={`/learner/modules/${module.id}`} className="block">
                <Button 
                  variant="ghost" 
                  className={cn(
                    "w-full h-11 rounded-none text-xs font-bold uppercase tracking-[0.2em] transition-all",
                    module.status === 'completed' 
                      ? "text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100" 
                      : "bg-slate-900 hover:bg-slate-800 text-white shadow-bespoke"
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
