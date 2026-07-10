'use client'

import { useState, useTransition } from 'react'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { Sparkles, CheckSquare, Square, Clock, CheckCircle, Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { markModuleComplete } from '@/lib/actions/progress.actions'
import { ModuleCohortEditor } from '@/components/admin/ModuleCohortEditor'
import { ModuleTeacherEditor } from '@/components/admin/ModuleTeacherEditor'
import { toast } from 'sonner'

interface AdminOverrideTableProps {
  learnerId: string
  allModules: any[]
  availableCohorts?: string[]
  availableTeachers?: { id: string; full_name: string | null }[]
}

export function AdminOverrideTable({ learnerId, allModules, availableCohorts = [], availableTeachers = [] }: AdminOverrideTableProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isPending, startTransition] = useTransition()

  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const toggleAll = () => {
    if (selectedIds.size === allModules.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(allModules.map(m => m.id)))
    }
  }

  const handleBulkComplete = () => {
    if (selectedIds.size === 0) return

    startTransition(async () => {
      let successCount = 0
      let errorCount = 0

      // Execute sequentially to avoid race conditions or hammering the DB
      for (const moduleId of Array.from(selectedIds)) {
        const result = await markModuleComplete(learnerId, moduleId)
        if (result.success) {
          successCount++
        } else {
          errorCount++
        }
      }

      if (successCount > 0) {
        toast.success(`Successfully marked ${successCount} modules as complete.`)
      }
      if (errorCount > 0) {
        toast.error(`Failed to mark ${errorCount} modules.`)
      }

      setSelectedIds(new Set())
    })
  }

  return (
    <div className="flex flex-col">
      {/* Table Header Action Bar */}
      <div className="bg-transparent px-2 py-4 flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={toggleAll}
            className="flex items-center justify-center text-slate-500 hover:text-slate-600 transition-colors"
          >
            {selectedIds.size === allModules.length && allModules.length > 0 ? (
              <CheckSquare className="w-5 h-5 text-indigo-600" />
            ) : (
              <Square className="w-5 h-5" />
            )}
          </button>
          <span className="text-sm font-medium text-slate-600">
            {selectedIds.size} selected
          </span>
        </div>
        <Button 
          onClick={handleBulkComplete} 
          disabled={selectedIds.size === 0 || isPending}
          size="sm"
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm"
        >
          {isPending ? 'Processing...' : 'Bulk Mark Complete'}
        </Button>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full text-left min-w-[600px]">
          <thead className="border-b">
            <tr>
              <th className="w-16 px-8 py-5"></th>
              <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Module</th>
              <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status</th>
              <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Event Cohort</th>
              <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Teacher</th>
              <th className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Admin Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {allModules?.map((m: any) => (
              <tr key={m.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.has(m.id) ? 'bg-indigo-50/30' : ''}`}>
                <td className="px-8 py-6">
                  <button 
                    onClick={() => toggleSelection(m.id)}
                    className="flex items-center justify-center text-slate-500 hover:text-slate-600 transition-colors"
                  >
                    {selectedIds.has(m.id) ? (
                      <CheckSquare className="w-5 h-5 text-indigo-600" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>
                </td>
                <td className="px-8 py-6 font-bold text-slate-800">{m.title}</td>
                <td className="px-8 py-6">
                    {m.status === 'overdue' && (
                      <div className="inline-flex items-center gap-2 bg-rose-50 px-3 py-1 rounded-full border border-rose-100 text-rose-700">
                        <Bell className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Overdue</span>
                      </div>
                    )}
                    {m.status === 'in_progress' && (
                      <div className="inline-flex items-center gap-2 bg-blue-50 px-3 py-1 rounded-full border border-blue-100 text-blue-600">
                        <Clock className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">In Progress</span>
                      </div>
                    )}
                    {m.status === 'completed' && (
                      <div className="inline-flex items-center gap-2 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 text-emerald-700">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Completed</span>
                      </div>
                    )}
                    {m.status === 'not_started' && (
                      <div className="inline-flex items-center gap-2 bg-slate-50 px-3 py-1 rounded-full border border-slate-200 text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Pending</span>
                      </div>
                    )}
                </td>
                <td className="px-8 py-6">
                  <ModuleCohortEditor learnerId={learnerId} moduleId={m.id} currentCohort={m.cohort_label} availableCohorts={availableCohorts} />
                </td>
                <td className="px-8 py-6">
                  <ModuleTeacherEditor learnerId={learnerId} moduleId={m.id} currentTeacherId={m.teacher_id} availableTeachers={availableTeachers} />
                </td>
                <td className="px-8 py-6 text-right">
                  <MarkCompleteButton learnerId={learnerId} moduleId={m.id} currentStatus={m.status} allowUncomplete={true} />
                </td>
              </tr>
            ))}
            {(!allModules || allModules.length === 0) && (
              <tr>
                <td colSpan={5} className="px-8 py-20 text-slate-500 text-center italic">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <Sparkles className="w-6 h-6 text-slate-300" />
                    <span>No modules available to track.</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
