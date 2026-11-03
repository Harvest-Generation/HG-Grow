'use client'

import { useId, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FolderPlus, Settings2 } from 'lucide-react'
import { toast } from 'sonner'
import { saveTrackModuleGroup } from '@/lib/actions/modules'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'

type LessonOption = {
  id: string
  title: string
  module_code?: string | null
  module_group?: string | null
}

export function ModuleGroupDialog({
  trackId,
  lessons,
  groupName = null,
}: {
  trackId: string
  lessons: LessonOption[]
  groupName?: string | null
}) {
  const router = useRouter()
  const nameId = useId()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(groupName ?? '')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isPending, startTransition] = useTransition()
  const editing = groupName !== null

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setName(groupName ?? '')
      setSelectedIds(lessons.filter(lesson => lesson.module_group === groupName && groupName !== null).map(lesson => lesson.id))
    }
    setOpen(nextOpen)
  }

  function toggleLesson(id: string) {
    setSelectedIds(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  function handleSave() {
    if (selectedIds.length > 0 && !name.trim()) {
      toast.error('Enter a Module name')
      return
    }
    if (!editing && selectedIds.length === 0) {
      toast.error('Choose at least one lesson')
      return
    }

    startTransition(async () => {
      const result = await saveTrackModuleGroup(trackId, groupName, name, selectedIds)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(selectedIds.length === 0 ? 'Module removed; lessons remain in the Track' : editing ? 'Module updated' : 'Module created')
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={
        <Button variant="outline" size="sm" className="h-10 gap-2 px-3">
          {editing ? <Settings2 className="size-4" aria-hidden="true" /> : <FolderPlus className="size-4" aria-hidden="true" />}
          {editing ? 'Manage' : 'Create Module'}
        </Button>
      } />
      <DialogContent className="sm:max-w-lg max-h-[min(85vh,760px)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">{editing ? 'Manage Module' : 'Create Module'}</DialogTitle>
          <DialogDescription>
            Select the existing lessons that belong together. Lessons not selected remain in the Track or their current Module.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={nameId} className="text-sm font-semibold">Module name</label>
            <Input
              id={nameId}
              value={name}
              onChange={event => setName(event.target.value)}
              maxLength={100}
              placeholder="e.g. Prayer"
              className="h-11"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">Lessons in this Module</p>
              <span className="text-xs text-muted-foreground tabular-nums">{selectedIds.length} selected</span>
            </div>
            {lessons.length === 0 ? (
              <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">Add lessons to this Track first.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-lg border divide-y">
                {lessons.map(lesson => (
                  <label key={lesson.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/50">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(lesson.id)}
                      onChange={() => toggleLesson(lesson.id)}
                      className="size-4 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 flex-1 text-sm font-medium">
                      {lesson.module_code && <span className="mr-2 font-mono text-xs text-muted-foreground">{lesson.module_code}</span>}
                      {lesson.title}
                    </span>
                    {lesson.module_group && lesson.module_group !== groupName && (
                      <span className="max-w-28 truncate text-xs text-muted-foreground" title={lesson.module_group}>{lesson.module_group}</span>
                    )}
                  </label>
                ))}
              </div>
            )}
            {editing && <p className="text-xs text-muted-foreground">Uncheck every lesson and save to remove this Module. Its lessons stay in the Track.</p>}
          </div>
        </div>

        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSave} disabled={isPending || lessons.length === 0}>
            {isPending ? 'Saving…' : editing && selectedIds.length === 0 ? 'Remove Module' : editing ? 'Save Module' : 'Create Module'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
