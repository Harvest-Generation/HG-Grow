'use client'

import { useTransition } from 'react'
import { Button } from '@/components/ui/button'

interface MarkCompleteButtonProps {
  learnerId: string
  moduleId: string
  currentStatus: string
}

export function MarkCompleteButton({ learnerId, moduleId, currentStatus }: MarkCompleteButtonProps) {
  const [isPending, startTransition] = useTransition()

  const handleMarkComplete = () => {
    startTransition(async () => {
      // In reality, this will hit a server action like: markModuleComplete(learnerId, moduleId)
      alert('Module marked as complete! (Mocked)')
    })
  }

  if (currentStatus === 'completed') {
    return (
      <span className="text-emerald-700 font-semibold text-sm">
        Completed ✓
      </span>
    )
  }

  return (
    <Button 
      onClick={handleMarkComplete} 
      disabled={isPending} 
      size="sm"
      className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
    >
      {isPending ? 'Saving...' : 'Mark Complete'}
    </Button>
  )
}
