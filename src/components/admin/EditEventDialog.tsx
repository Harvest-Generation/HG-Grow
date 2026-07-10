'use client'

import { useState, useTransition, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { updateEvent, getTeachersForEvent } from '@/lib/actions/events.actions'
import { toast } from 'sonner'
import { Loader2, QrCode } from 'lucide-react'
import { DateTimePicker } from '@/components/ui/datetime-picker'
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface EditEventDialogProps {
  event: any
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditEventDialog({ event, open, onOpenChange }: EditEventDialogProps) {
  const [eventName, setEventName] = useState(event?.name || '')
  const [startDate, setStartDate] = useState<Date | undefined>(event?.start_date ? new Date(event.start_date) : undefined)
  const [endDate, setEndDate] = useState<Date | undefined>(event?.end_date ? new Date(event.end_date) : undefined)
  const [teachers, setTeachers] = useState<{id: string, full_name: string | null}[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [selectedTeacherId, setSelectedTeacherId] = useState(event?.teacher_id || event?.created_by || '')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (open && event) {
      setEventName(event.name)
      setStartDate(event.start_date ? new Date(event.start_date) : undefined)
      setEndDate(event.end_date ? new Date(event.end_date) : undefined)
      setSelectedTeacherId(event.teacher_id || event.created_by || '')
      getTeachersForEvent().then(data => {
        setIsAdmin(data.isAdmin)
        setTeachers(data.teachers)
      })
    }
  }, [open, event])

  function handleEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!eventName.trim()) return
    
    if (startDate && endDate && startDate > endDate) {
      toast.error('Start time must be before end time.')
      return
    }

    startTransition(async () => {
      const result = await updateEvent(
        event.id,
        eventName.trim(), 
        selectedTeacherId || undefined,
        startDate ? startDate.toISOString() : undefined,
        endDate ? endDate.toISOString() : undefined
      )
      if (!result.success) {
        toast.error(result.error)
        return
      }

      toast.success('Event updated!')
      onOpenChange(false)
    })
  }

  function handleClose() {
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(val) => !val && handleClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border-slate-100">
        <div className="bg-slate-50 p-6 border-b border-slate-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold tracking-tighter text-slate-900 flex items-center gap-3">
              Edit Event
            </DialogTitle>
            <DialogDescription className="text-slate-500 font-medium">
              Update session details for this event.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6">
            <form onSubmit={handleEdit} className="space-y-6">

              {isAdmin && (
                <div className="space-y-2">
                  <label className="text-sm font-semibold tracking-tight text-slate-700 ml-1">Assign Teacher</label>
                  <Select 
                    value={selectedTeacherId} 
                    onValueChange={(val) => setSelectedTeacherId(val || '')} 
                    required 
                  >
                    <SelectTrigger className="h-12 w-full px-4 rounded-xl border-slate-200 bg-slate-50 text-slate-900 font-normal text-sm focus-visible:ring-indigo-500/30 shadow-none">
                      <span data-slot="select-value" className={cn("flex flex-1 text-left truncate", !selectedTeacherId && "text-slate-500")}>
                        {selectedTeacherId 
                          ? teachers.find(t => t.id === selectedTeacherId)?.full_name || '-- Select Teacher --'
                          : '-- Select Teacher --'}
                      </span>
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {teachers.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.full_name || 'Anonymous Teacher'}
                        </SelectItem>
                      ))}
                      {teachers.length === 0 && (
                         <SelectItem value="None" disabled>
                           No active teachers/admins found
                         </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-tight text-slate-700 ml-1">Event / Cohort Name</label>
                <Input
                  placeholder="e.g. Youth Camp 2026 - Day 1"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="h-12 px-4 rounded-xl border-slate-200 bg-slate-50 focus-visible:ring-indigo-500/30"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold tracking-tight text-slate-700 ml-1">Start Time (Optional)</label>
                  <DateTimePicker
                    date={startDate}
                    setDate={setStartDate}
                    placeholder="Pick start time"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold tracking-tight text-slate-700 ml-1">End Time (Optional)</label>
                  <DateTimePicker
                    date={endDate}
                    setDate={setEndDate}
                    placeholder="Pick end time"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="ghost" onClick={handleClose} disabled={isPending} className="rounded-full">
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending || !eventName.trim() || (isAdmin && !selectedTeacherId)} className="rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold px-8">
                  {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
