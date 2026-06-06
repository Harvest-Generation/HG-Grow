import React from 'react'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { BookOpen, Clock, CheckCircle, ArrowRight, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export default async function LearnerModulesPage() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-8 text-center border border-dashed border-slate-200">
        <p className="text-slate-500">Failed to load modules: {result.error}</p>
      </div>
    )
  }

  const { modules } = result.data

  return (
    <div className="space-y-6 md:space-y-10 pb-12">
      <div className="border-b border-slate-200/60 pb-6">
        <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">Study Modules</h2>
        <p className="text-slate-500 text-sm mt-2">Access all Bible study materials and track your progress.</p>
      </div>

      <div className="grid gap-4 md:gap-6 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((module, idx) => (
          <div key={module.id} className="bg-white border border-slate-200/60 hover:border-slate-400 transition-colors flex flex-col h-full group shadow-sm sm:shadow-none">
            <div className="p-5 flex-1 flex flex-col">
              <div className="flex justify-between items-start mb-3">
                <span className="text-[9px] font-medium uppercase tracking-widest text-slate-500 border border-slate-200 px-2 py-0.5">
                  {module.category || 'Foundations'}
                </span>
                {module.status === 'completed' ? (
                  <CheckCircle className="w-4 h-4 text-slate-400" strokeWidth={1.5} />
                ) : module.status === 'in_progress' ? (
                  <Clock className="w-4 h-4 text-slate-900" strokeWidth={1.5} />
                ) : null}
              </div>
              <div className="text-xs font-serif text-slate-400 mb-1">Module {idx + 1}</div>
              <h4 className="text-base font-serif font-medium text-slate-900 leading-snug mb-3">
                {module.title}
              </h4>
              <p className="text-slate-500 text-sm line-clamp-2 mb-4">
                {module.description}
              </p>
              {module.estimated_minutes && (
                <p className="text-slate-500 text-[11px] flex items-center gap-1.5 mb-5">
                  <Clock className="w-3 h-3" strokeWidth={1.5} /> {module.estimated_minutes} minutes
                </p>
              )}
            </div>
            <div className="border-t border-slate-100 p-3 mt-auto">
              <Link href={`/learner/modules/${module.id}`} className="block w-full">
                <Button 
                  variant={module.status === 'completed' ? 'ghost' : 'default'} 
                  className={cn(
                    "w-full text-xs font-medium h-9 rounded-none transition-all shadow-none",
                    module.status === 'completed' 
                      ? "text-slate-500 hover:text-slate-900 hover:bg-slate-50" 
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                  )}
                >
                  {module.status === 'completed' ? 'View Again' : 
                   module.status === 'in_progress' ? 'Continue' : 'Start Module'}
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
