'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { updateCohort } from '@/lib/actions/profile.actions'
import { toast } from 'sonner'
import { Check, Edit2, Loader2, X } from 'lucide-react'

export function CohortEditor({ userId, currentCohort }: { userId: string, currentCohort: string }) {
  const [isEditing, setIsEditing] = useState(false)
  const [value, setValue] = useState(currentCohort)
  const [isPending, startTransition] = useTransition()

  const handleSave = () => {
    startTransition(async () => {
      const res = await updateCohort(userId, value.trim())
      if (res.success) {
        toast.success('Cohort updated successfully')
        setIsEditing(false)
      } else {
        toast.error(res.error || 'Failed to update cohort')
      }
    })
  }

  if (isEditing) {
    return (
      <div className="flex items-center gap-2">
        <Input 
          value={value} 
          onChange={e => setValue(e.target.value)} 
          className="h-8 w-40 text-xs" 
          placeholder="e.g. Fall 2026 Batch"
          disabled={isPending}
          autoFocus
          onKeyDown={e => {
            if (e.key === 'Enter') handleSave()
            if (e.key === 'Escape') setIsEditing(false)
          }}
        />
        <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-700 hover:text-emerald-700 hover:bg-emerald-50" onClick={handleSave} disabled={isPending}>
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:text-slate-600" onClick={() => setIsEditing(false)} disabled={isPending}>
          <X className="w-4 h-4" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 group">
      <span className="text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full">{currentCohort || 'No Cohort'}</span>
      <Button size="icon" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-blue-600" onClick={() => setIsEditing(true)}>
        <Edit2 className="w-3 h-3" />
      </Button>
    </div>
  )
}
