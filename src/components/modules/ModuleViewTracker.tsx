'use client'

import { useEffect } from 'react'
import { markModuleInProgress } from '@/lib/actions/progress.actions'

export function ModuleViewTracker({ moduleId }: { moduleId: string }) {
  useEffect(() => {
    void markModuleInProgress(moduleId, true)
  }, [moduleId])

  return null
}
