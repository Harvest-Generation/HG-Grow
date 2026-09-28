'use client'

import { useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { markModuleComplete, unmarkModuleComplete } from '@/lib/actions/progress.actions'
import { toast } from 'sonner'
import { CheckCircle2, Check, RotateCcw } from 'lucide-react'

interface MarkCompleteButtonProps {
  learnerId: string
  moduleId: string
  currentStatus: string
  readOnly?: boolean
  allowUncomplete?: boolean
}

export function MarkCompleteButton({ learnerId, moduleId, currentStatus, readOnly = false, allowUncomplete = false }: MarkCompleteButtonProps) {
  const [isPending, startTransition] = useTransition()

  const handleMarkComplete = () => {
    startTransition(async () => {
      const result = await markModuleComplete(learnerId, moduleId)
      if (result.success) {
        toast.success('Curriculum milestone synchronized.')
      } else {
        toast.error(result.error)
      }
    })
  }

  const handleUnmarkComplete = () => {
    startTransition(async () => {
      const result = await unmarkModuleComplete(learnerId, moduleId)
      if (result.success) {
        toast.success('Module marked as incomplete.')
      } else {
        toast.error(result.error)
      }
    })
  }

  if (currentStatus === 'completed') {
    if (readOnly && !allowUncomplete) {
      return (
        <div className="inline-flex w-full sm:w-auto justify-center items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shadow-sm whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          Marked Complete
        </div>
      )
    }

    if (allowUncomplete) {
      return (
        <Button 
          onClick={handleUnmarkComplete} 
          disabled={isPending}
          variant="outline"
          size="default"
          className="w-full sm:w-auto rounded-full bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700 text-xs font-bold shadow-sm px-6 gap-2 transition-all"
        >
          {isPending ? (
            <span className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full border-2 border-emerald-700/30 border-t-emerald-700 animate-spin" />
              Updating...
            </span>
          ) : (
            <>
              <RotateCcw className="w-4 h-4 text-emerald-500" />
              Undo Complete
            </>
          )}
        </Button>
      )
    }

    return (
      <div className="inline-flex w-full sm:w-auto justify-center items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shadow-sm whitespace-nowrap">
        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
        Marked Complete
      </div>
    )
  }

  if (readOnly) {
    return (
      <div className="inline-flex w-full sm:w-auto justify-center items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold shadow-sm whitespace-nowrap">
        <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        In Progress
      </div>
    )
  }

  return (
    <Button 
      onClick={handleMarkComplete} 
      disabled={isPending} 
      size="default"
      className="w-full sm:w-auto rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all px-6 gap-2"
    >
      {isPending ? (
        <span className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          Saving...
        </span>
      ) : (
        <>
          <Check className="w-4 h-4" />
          Mark as Complete
        </>
      )}
    </Button>
  )
}
