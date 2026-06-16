'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import { TeacherCombobox } from './TeacherCombobox'
import { autoAssignTeacher } from '@/lib/actions/teacher.actions'
import { toast } from 'sonner'

interface TeacherPromptDialogProps {
  teachers: { id: string; full_name: string | null }[]
  defaultOpen: boolean
  moduleId?: string
}

export function TeacherPromptDialog({ teachers, defaultOpen, moduleId }: TeacherPromptDialogProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [teacherId, setTeacherId] = useState('')
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  if (!defaultOpen) return null

  function handleSubmit() {
    if (!teacherId) {
      toast.error('Please select a teacher to continue.')
      return
    }

    startTransition(async () => {
      const result = await autoAssignTeacher(teacherId, moduleId)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success('Teacher assigned successfully.')
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-[425px]" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Who is your teacher?</DialogTitle>
          <DialogDescription>
            Before you begin this lesson, please select your assigned teacher. This helps us track your progress.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <TeacherCombobox 
            teachers={teachers} 
            value={teacherId} 
            onChange={setTeacherId} 
            disabled={isPending}
          />
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={isPending} className="w-full">
            {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Continue to Lesson
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
