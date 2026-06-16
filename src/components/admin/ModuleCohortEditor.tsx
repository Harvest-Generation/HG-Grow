'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { updateModuleCohort } from '@/lib/actions/progress.actions'
import { toast } from 'sonner'
import { Check, Edit2, Loader2, X } from 'lucide-react'

export function ModuleCohortEditor({ learnerId, moduleId, currentCohort }: { learnerId: string, moduleId: string, currentCohort: string }) {
  const [isEditing, setIsEditing] = useState(false)
  const [value, setValue] = useState(currentCohort)
  const [isPending, startTransition] = useTransition()

  const handleSave = () => {
    startTransition(async () => {
      const res = await updateModuleCohort(learnerId, moduleId, value.trim())
      if (res.success) {
        toast.success('Event Cohort updated successfully')
        setIsEditing(false)
      } else {
        toast.error(res.error || 'Failed to update cohort')
      }
    })
  }

  if (isEditing) {
    return (
      <div className="flex items-center justify-start gap-1">
        <Input 
          value={value} 
          onChange={e => setValue(e.target.value)} 
          className="h-7 w-32 text-[10px] px-2" 
          placeholder="e.g. Spring 2026"
          disabled={isPending}
          autoFocus
          onKeyDown={e => {
            if (e.key === 'Enter') handleSave()
            if (e.key === 'Escape') setIsEditing(false)
          }}
        />
        <Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" onClick={handleSave} disabled={isPending}>
          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:text-slate-600" onClick={() => setIsEditing(false)} disabled={isPending}>
          <X className="w-3 h-3" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-start gap-2 group">
      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">{currentCohort || 'No Event'}</span>
      <Button size="icon" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-blue-600" onClick={() => setIsEditing(true)}>
        <Edit2 className="w-3 h-3" />
      </Button>
    </div>
  )
}
