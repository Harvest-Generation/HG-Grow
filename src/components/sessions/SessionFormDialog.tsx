'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, CalendarPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { DateTimePicker } from '@/components/ui/datetime-picker'
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'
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
  const [trackId, setTrackId] = useState('')
  const [moduleId, setModuleId] = useState(lockedModuleId ?? '')
  const [title, setTitle] = useState(session?.title ?? '')
  const [startsAt, setStartsAt] = useState<Date | undefined>(session ? new Date(session.startsAt) : undefined)
  const [endsAt, setEndsAt] = useState<Date | undefined>(session ? new Date(session.endsAt) : undefined)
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
    setStartsAt(undefined)
    setEndsAt(undefined)
    setTrackId('')
    setModuleId(lockedModuleId ?? '')
    setTeacherIds(new Set())
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!moduleId || !title.trim() || !startsAt || !endsAt) {
      toast.error('Module, title, start and end time are required.')
      return
    }
    if (endsAt <= startsAt) {
      toast.error('End time must be after start time.')
      return
    }
    if (teacherIds.size === 0) {
      toast.error('Assign at least one teacher.')
      return
    }
    const input = {
      title: title.trim(), startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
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

  const tracks = modules.filter(module => !module.parent_id)
  const lessons = modules.filter(module => module.parent_id === trackId)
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
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 ml-1">Track</label>
                <Select value={trackId} onValueChange={value => { setTrackId(value || ''); setModuleId('') }}>
                  <SelectTrigger className="h-12 w-full px-4 rounded-xl border-slate-200 bg-slate-50 text-sm shadow-none">
                    <span data-slot="select-value" className={cn('flex flex-1 text-left truncate', !trackId && 'text-slate-500')}>
                      {tracks.find(track => track.id === trackId)?.title ?? '-- Select Track --'}
                    </span>
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {tracks.map(track => <SelectItem key={track.id} value={track.id}>{track.title}</SelectItem>)}
                    {tracks.length === 0 && <SelectItem value="none" disabled>No modules you can teach</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 ml-1">Module</label>
                <Select value={moduleId} onValueChange={value => setModuleId(value || '')} disabled={!trackId}>
                  <SelectTrigger className="h-12 w-full px-4 rounded-xl border-slate-200 bg-slate-50 text-sm shadow-none disabled:opacity-50">
                    <span data-slot="select-value" className={cn('flex flex-1 text-left truncate', !moduleId && 'text-slate-500')}>
                      {lessons.find(lesson => lesson.id === moduleId)?.title ?? '-- Select Module --'}
                    </span>
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {lessons.map(lesson => (
                      <SelectItem key={lesson.id} value={lesson.id}>
                        {lesson.module_code ? `${lesson.module_code} — ` : ''}{lesson.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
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
              <label className="text-sm font-semibold text-slate-700 ml-1">Starts</label>
              <DateTimePicker date={startsAt} setDate={setStartsAt} placeholder="Pick start time" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 ml-1">Ends</label>
              <DateTimePicker date={endsAt} setDate={setEndsAt} placeholder="Pick end time" />
            </div>
          </div>
          <p className="text-xs text-slate-500 ml-1">Learners can check in from 30 minutes before the start until 30 minutes after the end.</p>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">Teachers</label>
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
