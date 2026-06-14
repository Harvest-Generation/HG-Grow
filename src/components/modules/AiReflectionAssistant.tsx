'use client'

import React, { useState, useTransition } from 'react'
import { Sparkles, Loader2, Feather } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { generateReflectionDraft } from '@/lib/actions/ai.actions'

interface Props {
  moduleTitle: string
  moduleCategory: string
}

export function AiReflectionAssistant({ moduleTitle, moduleCategory }: Props) {
  const [reflection, setReflection] = useState('')
  const [isPending, startTransition] = useTransition()

  function handleAiAssist() {
    if (isPending) return
    
    startTransition(async () => {
      const result = await generateReflectionDraft(moduleTitle, moduleCategory)
      if (result.success) {
        setReflection(result.data.draft + '\n\n')
      } else {
        setReflection('Error connecting to AI Assistant. Please ensure GEMINI_API_KEY is configured in your environment variables.')
      }
    })
  }

  return (
    <div className="bg-white/70 backdrop-blur-xl rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 sm:p-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
            <Feather className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800 tracking-tight">Module Reflection</h3>
            <p className="text-sm text-slate-500">Capture your thoughts and takeaways.</p>
          </div>
        </div>
        
        <Button 
          variant="outline" 
          onClick={handleAiAssist}
          disabled={isPending}
          className="rounded-full text-xs font-bold uppercase tracking-widest gap-2 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all border-slate-200 h-10 px-6 shadow-sm"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
          ) : (
            <Sparkles className="w-4 h-4 text-blue-500" />
          )}
          {isPending ? 'Generating...' : 'AI Starter Thought'}
        </Button>
      </div>

      <Textarea 
        value={reflection}
        onChange={(e) => setReflection(e.target.value)}
        placeholder="What did you learn? How does this apply to your life right now?"
        className="min-h-[200px] text-base p-6 rounded-3xl border-slate-200 focus-visible:ring-blue-500/20 focus-visible:border-blue-400 resize-none shadow-inner bg-slate-50/50"
      />
      
      <div className="mt-6 flex justify-end">
        <Button className="rounded-full h-12 px-8 bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20 font-bold tracking-wide">
          Save Reflection
        </Button>
      </div>
    </div>
  )
}
