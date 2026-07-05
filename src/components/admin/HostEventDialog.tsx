'use client'

import { useState, useTransition, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createEvent, getTeachersForEvent } from '@/lib/actions/events.actions'
import { toast } from 'sonner'
import { Loader2, QrCode } from 'lucide-react'
import { EventQrPoster } from '@/components/admin/EventQrPoster'
import { DateTimePicker } from '@/components/ui/datetime-picker'
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface HostEventDialogProps {
  moduleId?: string
  moduleTitle?: string
  allModules?: any[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function HostEventDialog({ moduleId, moduleTitle, allModules = [], open, onOpenChange }: HostEventDialogProps) {
  const [eventName, setEventName] = useState('')
  const [startDate, setStartDate] = useState<Date | undefined>(undefined)
  const [endDate, setEndDate] = useState<Date | undefined>(undefined)
  const [selectedParentId, setSelectedParentId] = useState('')
  const [selectedModuleId, setSelectedModuleId] = useState(moduleId || '')
  const [teachers, setTeachers] = useState<{id: string, full_name: string | null}[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [selectedTeacherId, setSelectedTeacherId] = useState('')
  const [isPending, startTransition] = useTransition()
  const [generatedLink, setGeneratedLink] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      getTeachersForEvent().then(data => {
        setIsAdmin(data.isAdmin)
        setTeachers(data.teachers)
      })
    }
  }, [open])

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!eventName.trim() || !selectedModuleId) return
    if (isAdmin && !selectedTeacherId) {
      toast.error('Please assign a teacher for this event.')
      return
    }
    
    if (startDate && endDate && startDate > endDate) {
      toast.error('Start time must be before end time.')
      return
    }

    startTransition(async () => {
      const result = await createEvent(
        selectedModuleId, 
        eventName.trim(), 
        selectedTeacherId || undefined,
        startDate ? startDate.toISOString() : undefined,
        endDate ? endDate.toISOString() : undefined
      )
      if (!result.success) {
        toast.error(result.error)
        return
      }

      toast.success('Event created!')
      const origin = window.location.origin
      setGeneratedLink(`${origin}/enroll?eventId=${result.data?.eventId}`)
    })
  }

  function handleClose() {
    onOpenChange(false)
    setTimeout(() => {
      setEventName('')
      setStartDate(undefined)
      setEndDate(undefined)
      if (!moduleId) {
        setSelectedParentId('')
        setSelectedModuleId('') // reset if not locked
      }
      setSelectedTeacherId('')
      setGeneratedLink(null)
    }, 300)
  }

  return (
    <Dialog open={open} onOpenChange={(val) => !val && handleClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border-slate-100">
        <div className="bg-slate-50 p-6 border-b border-slate-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold tracking-tighter text-slate-900 flex items-center gap-3">
              <QrCode className="w-6 h-6 text-indigo-600" />
              Host Event
            </DialogTitle>
            <DialogDescription className="text-slate-500 font-medium">
              {moduleTitle ? (
                <>Create a scannable tracking session for <strong>{moduleTitle}</strong>.</>
              ) : (
                <>Select a module and create a scannable tracking session.</>
              )}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6">
          {!generatedLink ? (
            <form onSubmit={handleCreate} className="space-y-6">
              {!moduleId && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold tracking-tight text-slate-700 ml-1">Module</label>
                    <Select 
                      value={selectedParentId} 
                      onValueChange={(val) => {
                        setSelectedParentId(val || '')
                        setSelectedModuleId('') // Reset lesson when module changes
                      }} 
                      required
                    >
                      <SelectTrigger className="h-12 w-full px-4 rounded-xl border-slate-200 bg-slate-50 text-slate-900 font-normal text-sm focus-visible:ring-indigo-500/30 shadow-none">
                        <span data-slot="select-value" className={cn("flex flex-1 text-left truncate", !selectedParentId && "text-slate-500")}>
                          {selectedParentId 
                            ? allModules.find(m => m.id === selectedParentId)?.title || '-- Select Module --'
                            : '-- Select Module --'}
                        </span>
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px]">
                        {allModules.filter(m => !m.parent_id).map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold tracking-tight text-slate-700 ml-1">Lesson</label>
                    <Select 
                      value={selectedModuleId} 
                      onValueChange={(val) => setSelectedModuleId(val || '')} 
                      required 
                      disabled={!selectedParentId}
                    >
                      <SelectTrigger className="h-12 w-full px-4 rounded-xl border-slate-200 bg-slate-50 text-slate-900 font-normal text-sm focus-visible:ring-indigo-500/30 shadow-none disabled:opacity-50">
                        <span data-slot="select-value" className={cn("flex flex-1 text-left truncate", !selectedModuleId && "text-slate-500")}>
                          {selectedModuleId 
                            ? allModules.find(m => m.id === selectedModuleId)?.title || '-- Select Lesson --'
                            : '-- Select Lesson --'}
                        </span>
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px]">
                        {allModules.filter(m => m.parent_id === selectedParentId).map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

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
                         <SelectItem value="none" disabled>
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
                  autoFocus={!!moduleId}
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
                <Button type="submit" disabled={isPending || !eventName.trim() || !selectedModuleId || (isAdmin && !selectedTeacherId)} className="rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold px-8">
                  {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Generate Link
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <EventQrPoster 
              eventName={eventName}
              moduleTitle={moduleTitle || allModules.find(m => m.id === selectedModuleId)?.title || ''}
              generatedLink={generatedLink}
              onDone={handleClose}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
