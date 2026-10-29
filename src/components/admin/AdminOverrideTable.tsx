'use client'

import { useState, useTransition } from 'react'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { Sparkles, CheckSquare, Square, Clock, CheckCircle, Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { markModuleComplete } from '@/lib/actions/progress.actions'
import { ModuleCohortEditor } from '@/components/admin/ModuleCohortEditor'
import { toast } from 'sonner'

interface AdminOverrideTableProps {
  learnerId: string
  allModules: any[]
  availableCohorts?: string[]
}

export function AdminOverrideTable({ learnerId, allModules, availableCohorts = [] }: AdminOverrideTableProps) {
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
        toast.success(`Manual completion recorded for ${successCount} module(s).`)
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
      <div className="bg-transparent px-2 py-4 flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-4">
          <button
            onClick={toggleAll}
            className="-m-2 flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:text-slate-600 transition-colors"
          >
            {selectedIds.size === allModules.length && allModules.length > 0 ? (
              <CheckSquare className="w-5 h-5 text-primary" />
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
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg"
        >
          {isPending ? 'Processing...' : 'Manual Completion Override'}
        </Button>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full text-left min-w-[600px]">
          <thead className="border-b">
            <tr>
              <th className="w-16 px-2 py-2"></th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600">Module</th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600">Status</th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600">Cohort Label</th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600 text-right">Manual Override</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {allModules?.map((m: any) => (
              <tr key={m.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.has(m.id) ? 'bg-primary/5' : ''}`}>
                <td className="px-2 py-2">
                  <button
                    onClick={() => toggleSelection(m.id)}
                    className="-m-2 flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:text-slate-600 transition-colors"
                  >
                    {selectedIds.has(m.id) ? (
                      <CheckSquare className="w-5 h-5 text-primary" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>
                </td>
                <td className="px-2 py-2 font-bold text-slate-800">{m.title}</td>
                <td className="px-2 py-2">
                    {m.status === 'overdue' && (
                      <div className="inline-flex items-center gap-2 bg-rose-50 px-3 py-1 rounded-full text-rose-700 whitespace-nowrap">
                        <Bell className="w-3.5 h-3.5" />
                        <span className="text-xs font-semibold">Overdue</span>
                      </div>
                    )}
                    {m.status === 'in_progress' && (
                      <div className="inline-flex items-center gap-2 bg-amber-50 px-3 py-1 rounded-full text-amber-700 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5" />
                        <span className="text-xs font-semibold">In Progress</span>
                      </div>
                    )}
                    {m.status === 'completed' && (
                      <div className="inline-flex items-center gap-2 bg-emerald-50 px-3 py-1 rounded-full text-emerald-700 whitespace-nowrap">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span className="text-xs font-semibold">Completed</span>
                      </div>
                    )}
                    {m.status === 'not_started' && (
                      <div className="inline-flex items-center gap-2 bg-slate-50 px-3 py-1 rounded-full text-slate-500 whitespace-nowrap">
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        <span className="text-xs font-semibold">Pending</span>
                      </div>
                    )}
                </td>
                <td className="px-2 py-2">
                  <ModuleCohortEditor learnerId={learnerId} moduleId={m.id} currentCohort={m.cohort_label} availableCohorts={availableCohorts} />
                </td>
                <td className="px-2 py-2 text-right">
                  <MarkCompleteButton learnerId={learnerId} moduleId={m.id} currentStatus={m.status} allowUncomplete={true} />
                </td>
              </tr>
            ))}
            {(!allModules || allModules.length === 0) && (
              <tr>
                <td colSpan={5} className="px-2 py-12 text-slate-500 text-center">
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
