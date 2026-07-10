'use client'

import { useState, useTransition } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { updateModuleCohort } from '@/lib/actions/progress.actions'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ModuleCohortEditor({ 
  learnerId, 
  moduleId, 
  currentCohort, 
  availableCohorts = [] 
}: { 
  learnerId: string, 
  moduleId: string, 
  currentCohort: string,
  availableCohorts?: string[]
}) {
  const [value, setValue] = useState(currentCohort || '')
  const [isPending, startTransition] = useTransition()

  const handleSave = (newValue: string) => {
    startTransition(async () => {
      const res = await updateModuleCohort(learnerId, moduleId, newValue === 'None' ? '' : newValue)
      if (res.success) {
        toast.success('Event Cohort updated successfully')
      } else {
        toast.error(res.error || 'Failed to update cohort')
      }
    })
  }

  return (
    <div className="flex items-center gap-2">
      <Select 
        value={value || 'None'} 
        onValueChange={(val: string | null) => {
          if (val === null) return
          const newValue = val === 'None' ? '' : val
          setValue(newValue)
          handleSave(newValue)
        }}
        disabled={isPending}
      >
        <SelectTrigger 
          size="sm"
          className={cn(
            "w-full min-w-[120px] max-w-[180px] h-8 text-xs font-semibold tracking-wide transition-all",
            value 
              ? "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100" 
              : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
          )}
        >
          <div className="flex items-center gap-2">
            <SelectValue placeholder="No Event" />
          </div>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="None" className="text-slate-500 italic font-medium">No Event</SelectItem>
          {availableCohorts.map(cohort => (
            <SelectItem key={cohort} value={cohort} className="font-medium">{cohort}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />}
    </div>
  )
}
