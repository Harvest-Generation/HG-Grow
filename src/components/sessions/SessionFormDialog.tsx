'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, CalendarPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Checkbox } from '@/components/ui/checkbox'
import { appDate, APP_TIME_ZONE } from '@/lib/datetime'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectGroup, SelectLabel } from '@/components/ui/select'
import { groupByTrack, moduleLabel } from '@/lib/curriculum/hierarchy'
import { cn } from '@/lib/utils'
import {
  createSession,
  getSessionModuleOptions,
  getSessionTeacherCandidates,
  updateSession,
  type SessionModuleOption,
  type TeacherCandidate,
} from '@/lib/actions/sessions.actions'

export type EditableSession = {
  id: string
  title: string
  moduleId: string
  moduleTitle: string
  startsAt: string
  endsAt: string
  teachers: { id: string }[]
}

interface SessionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-selected as teacher when eligible. */
  currentUserId?: string
  /** Edit mode when provided. */
  session?: EditableSession
  /** Locks the module (e.g. "Create session" from a curriculum row). */
  presetModule?: { id: string; title: string }
}

export function SessionFormDialog({ open, onOpenChange, currentUserId, session, presetModule }: SessionFormDialogProps) {
  const router = useRouter()
  const isEdit = Boolean(session)
  const lockedModuleId = session?.moduleId ?? presetModule?.id
  const [modules, setModules] = useState<SessionModuleOption[]>([])
  const [moduleId, setModuleId] = useState(lockedModuleId ?? '')
  const [title, setTitle] = useState(session?.title ?? '')
  const [startsAt, setStartsAt] = useState(session ? appDate(session.startsAt) : '')
  const [endsAt, setEndsAt] = useState(session ? appDate(session.endsAt) : '')
  const [candidates, setCandidates] = useState<TeacherCandidate[]>([])
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [teacherIds, setTeacherIds] = useState<Set<string>>(new Set(session?.teachers.map(teacher => teacher.id) ?? []))
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (open && !lockedModuleId) getSessionModuleOptions().then(setModules)
  }, [open, lockedModuleId])

  // Only Admins permitted to teach the module are offered as teachers.
  useEffect(() => {
    if (!open || !moduleId) {
      setCandidates([])
      return
    }
    let cancelled = false
    setLoadingCandidates(true)
    getSessionTeacherCandidates(moduleId).then(result => {
      if (cancelled) return
      setLoadingCandidates(false)
      if (!result.success) {
        toast.error(result.error)
        setCandidates([])
        return
      }
      setCandidates(result.data)
      const allowed = new Set(result.data.map(candidate => candidate.id))
      setTeacherIds(previous => {
        const kept = new Set([...previous].filter(id => allowed.has(id)))
        if (!isEdit && kept.size === 0 && currentUserId && allowed.has(currentUserId)) kept.add(currentUserId)
        return kept
      })
    })
    return () => { cancelled = true }
  }, [open, moduleId, isEdit, currentUserId])

  function toggleTeacher(id: string) {
    setTeacherIds(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function reset() {
    if (isEdit) return
    setTitle('')
    setStartsAt('')
    setEndsAt('')
    setModuleId(lockedModuleId ?? '')
    setTeacherIds(new Set())
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!moduleId || !title.trim() || !startsAt || !endsAt) {
      toast.error('Module, title, validity start and end dates are required.')
      return
    }
    if (endsAt < startsAt) {
      toast.error('End date must be on or after the start date.')
      return
    }
    if (teacherIds.size === 0) {
      toast.error('Assign at least one teacher.')
      return
    }
    const input = {
      title: title.trim(), startDate: startsAt, endDate: endsAt,
      teacherIds: Array.from(teacherIds),
    }
    startTransition(async () => {
      if (session) {
        const result = await updateSession(session.id, input)
        if (!result.success) return void toast.error(result.error)
        toast.success('Session updated')
        onOpenChange(false)
        router.refresh()
        return
      }
      const result = await createSession(moduleId, input)
      if (!result.success) return void toast.error(result.error)
      toast.success('Session created')
      onOpenChange(false)
      reset()
      router.push(`/admin/sessions/${result.data.sessionId}`)
    })
  }

  const groups = groupByTrack(modules).filter(group => group.modules.length > 0)
  const selectedModule = modules.find(module => module.id === moduleId && module.parent_id)
  const lockedTitle = session?.moduleTitle ?? presetModule?.title

  return (
    <Dialog open={open} onOpenChange={value => { onOpenChange(value); if (!value) reset() }}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border-slate-100">
        <div className="bg-slate-50 p-6 border-b border-slate-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold tracking-tighter text-slate-900 flex items-center gap-3">
              <CalendarPlus className="w-6 h-6 text-indigo-600" />
              {isEdit ? 'Edit Session' : 'Create Session'}
            </DialogTitle>
            <DialogDescription className="text-slate-500 font-medium">
              {lockedTitle ? <>Curriculum session for <strong>{lockedTitle}</strong>.</> : 'Schedule a curriculum session for a module.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {!lockedModuleId && (
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">Module</label>
              {/* Grouped by Track; only Modules you may teach are offered, Tracks are headings. */}
              <Select value={moduleId} onValueChange={value => setModuleId(value || '')}>
                <SelectTrigger className="h-12 w-full px-4 rounded-xl border-slate-200 bg-slate-50 text-sm shadow-none" aria-label="Module">
                  <span data-slot="select-value" className={cn('flex flex-1 text-left truncate', !selectedModule && 'text-slate-500')}>
                    {selectedModule ? moduleLabel(selectedModule) : '-- Select Module --'}
                  </span>
                </SelectTrigger>
                <SelectContent className="max-h-[320px]">
                  {groups.map(({ track, modules: trackModules }) => (
                    <SelectGroup key={track.id}>
                      <SelectLabel>{track.title}</SelectLabel>
                      {trackModules.map(module => (
                        <SelectItem key={module.id} value={module.id}>{moduleLabel(module)}</SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                  {groups.length === 0 && <SelectItem value="none" disabled>No Modules you can teach</SelectItem>}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">Session Title</label>
            <Input
              placeholder="e.g. Foundations Class — Week 1"
              value={title}
              maxLength={200}
              onChange={event => setTitle(event.target.value)}
              className="h-12 px-4 rounded-xl border-slate-200 bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1" htmlFor="session-start-date">Valid from</label>
              <DatePicker id="session-start-date" label="Valid from" value={startsAt} onChange={value => {
                setStartsAt(value)
                if (!endsAt || endsAt < value) setEndsAt(value)
              }} disabled={isPending} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1" htmlFor="session-end-date">Valid through</label>
              <DatePicker id="session-end-date" label="Valid through" value={endsAt} min={startsAt || undefined} onChange={setEndsAt} disabled={isPending} />
            </div>
          </div>
          <p className="text-xs text-slate-500 ml-1">The session and QR code are valid for the entire selected date range, including both dates ({APP_TIME_ZONE}).</p>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">Session teachers</label>
            <div className="border rounded-xl divide-y max-h-48 overflow-y-auto bg-white">
              {!moduleId && <p className="p-4 text-sm text-slate-500">Select a module to see who can teach it.</p>}
              {moduleId && loadingCandidates && <p className="p-4 text-sm text-slate-500">Loading teachers…</p>}
              {moduleId && !loadingCandidates && candidates.length === 0 && (
                <p className="p-4 text-sm text-slate-500">No Admins have teaching permission for this module.</p>
              )}
              {!loadingCandidates && candidates.map(candidate => (
                <label key={candidate.id} className="flex items-center gap-3 p-3 hover:bg-slate-50 cursor-pointer">
                  <Checkbox checked={teacherIds.has(candidate.id)} onCheckedChange={() => toggleTeacher(candidate.id)} />
                  <span className="text-sm font-medium text-slate-800">{candidate.fullName || 'Unnamed Admin'}</span>
                  {candidate.id === currentUserId && <span className="text-xs text-slate-500">(you)</span>}
                  {candidate.isSuperAdmin && <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-indigo-600">Super Admin</span>}
                </label>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending} className="rounded-full">
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold px-8">
              {isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {isEdit ? 'Save Changes' : 'Create Session'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
