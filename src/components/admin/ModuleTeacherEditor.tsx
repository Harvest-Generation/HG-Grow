'use client'

import { useState, useTransition } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { assignTeacherToModule } from '@/lib/actions/progress.actions'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ModuleTeacherEditor({ 
  learnerId, 
  moduleId, 
  currentTeacherId, 
  availableTeachers = [] 
}: { 
  learnerId: string, 
  moduleId: string, 
  currentTeacherId: string,
  availableTeachers?: { id: string, full_name: string | null }[]
}) {
  const [value, setValue] = useState(currentTeacherId || '')
  const [isPending, startTransition] = useTransition()

  const handleSave = (newValue: string) => {
    startTransition(async () => {
      const res = await assignTeacherToModule(learnerId, moduleId, newValue === 'None' ? '' : newValue)
      if (res.success) {
        toast.success('Teacher updated successfully')
      } else {
        toast.error(res.error || 'Failed to update teacher')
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
              ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100" 
              : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
          )}
        >
          <div className="flex items-center gap-2">
            <SelectValue placeholder="No Teacher">
              {value && value !== 'None' ? availableTeachers.find(t => t.id === value)?.full_name || value : 'No Teacher'}
            </SelectValue>
          </div>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="None" className="text-slate-500 italic font-medium">No Teacher</SelectItem>
          {availableTeachers.map(t => (
            <SelectItem key={t.id} value={t.id} className="font-medium">{t.full_name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />}
    </div>
  )
}
