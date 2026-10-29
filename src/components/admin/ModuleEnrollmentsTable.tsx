'use client'

import { useState, useTransition } from 'react'
import { MarkCompleteButton } from '@/components/modules/MarkCompleteButton'
import { Sparkles, CheckSquare, Square, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { markModuleComplete } from '@/lib/actions/progress.actions'
import { toast } from 'sonner'
import Link from 'next/link'

interface Learner {
  id: string
  full_name: string | null
  email: string
  status: string
}

interface ModuleEnrollmentsTableProps {
  moduleId: string
  learners: Learner[]
  basePath?: string
  /** Hide manual completion overrides (viewer lacks authority; the server enforces it regardless). */
  readOnly?: boolean
}

export function ModuleEnrollmentsTable({ moduleId, learners, basePath = '/admin', readOnly = false }: ModuleEnrollmentsTableProps) {
  const profileBasePath = basePath === '/admin' ? '/admin/users' : '/admin/learners'
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isPending, startTransition] = useTransition()

  const filteredLearners = learners.filter(l =>
    (l.full_name?.toLowerCase() || '').includes(search.toLowerCase()) ||
    l.email.toLowerCase().includes(search.toLowerCase())
  )

  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const toggleAll = () => {
    if (selectedIds.size === filteredLearners.length && filteredLearners.length > 0) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredLearners.map(l => l.id)))
    }
  }

  const handleBulkComplete = () => {
    if (selectedIds.size === 0) return

    startTransition(async () => {
      let successCount = 0
      let errorCount = 0

      // Execute sequentially to avoid race conditions or hammering the DB
      for (const learnerId of Array.from(selectedIds)) {
        const result = await markModuleComplete(learnerId, moduleId)
        if (result.success) {
          successCount++
        } else {
          errorCount++
        }
      }

      if (successCount > 0) {
        toast.success(`Manual completion recorded for ${successCount} learner(s).`)
      }
      if (errorCount > 0) {
        toast.error(`Failed to update ${errorCount} learners.`)
      }

      setSelectedIds(new Set())
    })
  }

  return (
    <div className="bg-white border rounded-xl overflow-hidden flex flex-col">
      <div className="p-6 border-b flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md w-full group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors" />
          <Input
            placeholder="Search learners by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-11 h-11 w-full rounded-lg text-base border-border focus-visible:ring-primary/30 transition-colors"
          />
        </div>
      </div>

      {!readOnly && (
        <>
      {/* Table Header Action Bar */}
      <div className="bg-slate-50 px-8 py-4 border-b flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={toggleAll}
            className="flex items-center justify-center text-slate-500 hover:text-slate-600 transition-colors"
          >
            {selectedIds.size === filteredLearners.length && filteredLearners.length > 0 ? (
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
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
        >
          {isPending ? 'Processing...' : 'Manual Completion Override'}
        </Button>
      </div>

        </>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b bg-slate-50">
            <tr>
              <th className="w-16 px-2 py-2"></th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600">Learner</th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600">Status</th>
              <th className="px-2 py-2 text-xs font-semibold text-slate-600 text-right">Manual Override</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredLearners.map((l: any) => (
              <tr key={l.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.has(l.id) ? 'bg-primary/5' : ''}`}>
                <td className="px-2 py-2">
                  {!readOnly && <button
                    onClick={() => toggleSelection(l.id)}
                    className="flex items-center justify-center text-slate-500 hover:text-slate-600 transition-colors"
                  >
                    {selectedIds.has(l.id) ? (
                      <CheckSquare className="w-5 h-5 text-primary" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>}
                </td>
                <td className="px-2 py-2">
                  <Link href={`${profileBasePath}/${l.id}`} className="block hover:opacity-80 transition-opacity">
                    <div className="font-bold text-slate-800 hover:text-primary transition-colors">{l.full_name || '—'}</div>
                    <div className="text-sm text-slate-500">{l.email}</div>
                  </Link>
                </td>
                <td className="px-2 py-2">
                  <span className={`inline-block whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${
                    l.status === 'completed' ? 'bg-emerald-50 text-emerald-700 ' :
                    l.status === 'in_progress' ? 'bg-amber-50 text-amber-700 ' :
                    'bg-slate-50 text-slate-600 '
                  }`}>
                    {l.status.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-2 py-2 text-right">
                  <MarkCompleteButton learnerId={l.id} moduleId={moduleId} currentStatus={l.status} allowUncomplete={true} readOnly={readOnly} />
                </td>
              </tr>
            ))}
            {filteredLearners.length === 0 && (
              <tr>
                <td colSpan={4} className="px-2 py-20 text-slate-500 text-center">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <Sparkles className="w-6 h-6 text-slate-300" />
                    <span>No learners found.</span>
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
