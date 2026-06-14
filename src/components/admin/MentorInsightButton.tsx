'use client'

import React, { useState, useTransition } from 'react'
import { Sparkles, Loader2, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { generateMentorInsight } from '@/lib/actions/ai.actions'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

interface Props {
  learnerName: string
  daysSinceActivity: number
  currentModule: string
  status: string
}

export function MentorInsightButton({ learnerName, daysSinceActivity, currentModule, status }: Props) {
  const [insight, setInsight] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)

  function handleGenerate() {
    if (insight) return // Already generated
    
    startTransition(async () => {
      const result = await generateMentorInsight(learnerName, daysSinceActivity, currentModule, status)
      if (result.success) {
        setInsight(result.data.insight)
      } else {
        setInsight('Error: Ensure GEMINI_API_KEY is configured. ' + result.error)
      }
    })
  }

  return (
    <Popover open={open} onOpenChange={(val) => {
      setOpen(val)
      if (val && !insight) handleGenerate()
    }}>
      <PopoverTrigger className="p-2 text-slate-300 hover:text-blue-500 transition-colors bg-white hover:bg-blue-50 border border-slate-100 hover:border-blue-200 rounded-full shadow-sm">
        <Sparkles className="w-4 h-4" />
      </PopoverTrigger>
      <PopoverContent className="w-80 p-5 rounded-[1.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.12)] border-white/80 bg-white/95 backdrop-blur-xl animate-in zoom-in-95" align="end">
        <div className="flex items-center gap-2 mb-3 border-b border-slate-100 pb-3">
          <div className="p-1.5 bg-blue-100 text-blue-600 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-widest">AI Mentor Insight</h4>
        </div>
        
        {isPending ? (
          <div className="flex flex-col items-center justify-center py-6 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Analyzing Learner...</span>
          </div>
        ) : insight ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed font-medium">
              {insight}
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center py-4">Failed to analyze.</p>
        )}
      </PopoverContent>
    </Popover>
  )
}
