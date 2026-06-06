'use client'

import { useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { markModuleComplete } from '@/lib/actions/progress.actions'
import { toast } from 'sonner'

interface MarkCompleteButtonProps {
  learnerId: string
  moduleId: string
  currentStatus: string
}

export function MarkCompleteButton({ learnerId, moduleId, currentStatus }: MarkCompleteButtonProps) {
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

  if (currentStatus === 'completed') {
    return (
      <div className="flex items-center gap-2 text-primary font-serif italic text-sm">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        Mastered
      </div>
    )
  }

  return (
    <Button 
      onClick={handleMarkComplete} 
      disabled={isPending} 
      size="sm"
      variant="ghost"
      className="h-8 rounded-none text-[10px] font-bold uppercase tracking-widest border border-slate-100 hover:bg-primary hover:text-white transition-all shadow-none"
    >
      {isPending ? 'Syncing...' : 'Mark Mastery'}
    </Button>
  )
}
