import React from 'react'
import { 
  BookOpen, 
  CheckCircle, 
  Clock, 
  ArrowRight,
  FileText,
  Download,
  Star
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getLearnerDashboardData } from '@/lib/actions/learner.actions'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export default async function LearnerDashboard() {
  const result = await getLearnerDashboardData()
  
  if (!result.success) {
    return (
      <div className="p-8 text-center border border-dashed border-slate-200">
        <p className="text-slate-500">Failed to load dashboard: {result.error}</p>
      </div>
    )
  }

  const { progress, completedModules, totalModules, teacher, modules } = result.data

  const continueModule = modules.find(m => m.status === 'in_progress') || modules.find(m => m.status === 'not_started')

  return (
    <div className="space-y-10 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200/60 pb-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">Welcome back.</h2>
          <p className="text-slate-500 text-sm">You're doing great. Keep growing in the Word.</p>
        </div>
        <div className="border border-slate-200/60 bg-white p-3 flex items-center gap-4">
          <div className="w-8 h-8 bg-slate-100 flex items-center justify-center text-slate-400 border border-slate-200">
            <Star className="w-4 h-4 fill-current" />
          </div>
          <div>
            <p className="text-[10px] font-medium text-slate-500 uppercase tracking-widest mb-0.5">Your Teacher</p>
            <p className="text-sm font-serif font-medium text-slate-900">{teacher?.fullName ?? 'Unassigned'}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 relative bg-white border border-slate-200/60 flex flex-col justify-between">
          <div className="p-6 md:p-8 relative z-10 flex flex-col h-full justify-between">
            <div>
              <h3 className="text-lg font-serif font-medium text-slate-900 mb-1">Current Progress</h3>
              <p className="text-slate-500 text-sm max-w-md">Overall completion of your Bible study journey.</p>
            </div>
            <div className="space-y-6 mt-8">
              <div className="flex justify-between items-end">
                <div className="text-4xl md:text-5xl font-serif text-slate-900 tracking-tight">{progress}%</div>
                <div className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 border border-slate-200/60">{completedModules} of {totalModules} modules completed</div>
              </div>
              <div className="h-2 bg-slate-100 w-full">
                <div className="h-full bg-slate-900 transition-all duration-1000 ease-out" style={{ width: `${progress}%` }} />
              </div>
              {continueModule && (
                <Link href={`/learner/modules/${continueModule.id}`}>
                  <Button className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white font-medium h-9 px-6 rounded-none shadow-none mt-2 text-sm">
                    {continueModule.status === 'in_progress' ? 'Continue Learning' : 'Start Next Module'} <ArrowRight className="w-3.5 h-3.5 ml-2" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/60 p-6">
          <h3 className="text-lg font-serif font-medium text-slate-900 mb-6 border-b border-slate-100 pb-3">Quick Stats</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-3">
                <div className="text-slate-400">
                  <CheckCircle className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <span className="text-sm text-slate-600">Completed</span>
              </div>
              <span className="font-serif text-lg text-slate-900">{completedModules}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-t border-slate-50">
              <div className="flex items-center gap-3">
                <div className="text-slate-400">
                  <Clock className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <span className="text-sm text-slate-600">Modules Remaining</span>
              </div>
              <span className="font-serif text-lg text-slate-900">{totalModules - completedModules}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-t border-slate-50">
              <div className="flex items-center gap-3">
                <div className="text-slate-400">
                  <FileText className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <span className="text-sm text-slate-600">Total Modules</span>
              </div>
              <span className="font-serif text-lg text-slate-900">{totalModules}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="border-b border-slate-200/60 pb-4">
          <h3 className="text-lg font-serif font-medium text-slate-900">Your Learning Path</h3>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {modules.map((module, idx) => (
            <div key={module.id} className="bg-white border border-slate-200/60 hover:border-slate-400 transition-colors flex flex-col h-full group">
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
                {module.estimated_minutes && (
                  <p className="text-slate-500 text-xs flex items-center gap-1.5 mb-5">
                    <Clock className="w-3.5 h-3.5" strokeWidth={1.5} /> {module.estimated_minutes} minutes
                  </p>
                )}
                <div className="mt-auto">
                  <Link href={`/learner/modules/${module.id}`}>
                    <Button variant="outline" className="w-full bg-transparent hover:bg-slate-50 text-slate-600 border-slate-200 h-8 rounded-none text-xs transition-colors">
                      <Download className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} /> View Notes
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="border-t border-slate-100 p-3 mt-auto">
                <Link href={`/learner/modules/${module.id}`}>
                  <Button 
                    variant={module.status === 'completed' ? 'ghost' : 'default'} 
                    className={cn(
                      "w-full text-xs font-medium h-8 rounded-none transition-all shadow-none",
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
    </div>
  )
}

