'use client'

import React, { useState, useTransition } from 'react'
import { MoreHorizontal, Trash2, Eye, EyeOff, Archive, ArchiveRestore, UploadCloud, QrCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { UploadPdfDialog } from './UploadPdfDialog'
import { SessionFormDialog } from '@/components/sessions/SessionFormDialog'
import { deleteModule, setLessonArchived, setTrackHidden } from '@/lib/actions/modules'
import { toast } from 'sonner'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface ModuleRowActionsProps {
  moduleId: string
  moduleTitle: string
  currentVersion: number
  onDeleted?: () => void
  isTrack?: boolean
  archivedAt?: string | null
  hiddenAt?: string | null
  onVisibilityChange?: (inactive: boolean) => void
}

export function ModuleRowActions({ moduleId, moduleTitle, currentVersion, onDeleted, isTrack, archivedAt, hiddenAt, onVisibilityChange }: ModuleRowActionsProps) {
  const router = useRouter()
  const inactive = Boolean(isTrack ? hiddenAt : archivedAt)
  const [isUploadPdfOpen, setIsUploadPdfOpen] = useState(false)
  const [isCreateSessionOpen, setIsCreateSessionOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function toggleVisibility() {
    startTransition(async () => {
      const result = isTrack ? await setTrackHidden(moduleId, !inactive) : await setLessonArchived(moduleId, !inactive)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(isTrack ? (inactive ? 'Track shown to learners' : 'Track hidden from learners') : (inactive ? 'Lesson unarchived' : 'Lesson archived'))
      onVisibilityChange?.(!inactive)
      router.refresh()
    })
  }

  function confirmDelete() {
    startTransition(async () => {
      const result = await deleteModule(moduleId)
      if (result.success) {
        toast.success(isTrack ? 'Track deleted' : 'Lesson deleted')
        setIsDeleteDialogOpen(false)
        onDeleted?.()
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {!isTrack && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-slate-500 hover:text-primary"
          onClick={() => setIsUploadPdfOpen(true)}
          title="Upload PDF"
        >
          <UploadCloud className="w-4 h-4" />
        </Button>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-primary border-none shadow-none">
              <MoreHorizontal className="w-5 h-5" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
               Options
            </div>

            <DropdownMenuItem
              render={<Link href={`/admin/modules/${moduleId}`} />}
              className="cursor-pointer"
            >
              <Eye className="w-4 h-4 mr-2" />
              View Details
            </DropdownMenuItem>

            {!isTrack && (
              <>
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => setIsUploadPdfOpen(true)}
                >
                  <UploadCloud className="w-4 h-4 mr-2" />
                  Upload PDF
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => setIsCreateSessionOpen(true)}
                >
                  <QrCode className="w-4 h-4 mr-2 text-primary" />
                  Create Session
                </DropdownMenuItem>
              </>
            )}

            <DropdownMenuItem className="cursor-pointer" onClick={toggleVisibility} disabled={isPending}>
              {isTrack ? (inactive ? <Eye className="w-4 h-4 mr-2" /> : <EyeOff className="w-4 h-4 mr-2" />) :
                (inactive ? <ArchiveRestore className="w-4 h-4 mr-2" /> : <Archive className="w-4 h-4 mr-2" />)}
              {isTrack ? (inactive ? 'Show Track' : 'Hide Track') : (inactive ? 'Unarchive Lesson' : 'Archive Lesson')}
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className="text-red-600 focus:text-red-600 cursor-pointer"
              onClick={() => setIsDeleteDialogOpen(true)}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete {isTrack ? 'Track' : 'Lesson'}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {isTrack ? 'Track' : 'Lesson'}</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{moduleTitle}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsDeleteDialogOpen(false)} disabled={isPending}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={isPending}>
              {isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!isTrack && (
        <>
          <UploadPdfDialog
            moduleId={moduleId}
            moduleTitle={moduleTitle}
            currentVersion={currentVersion}
            open={isUploadPdfOpen}
            onOpenChange={setIsUploadPdfOpen}
          />
          <SessionFormDialog
            presetModule={{ id: moduleId, title: moduleTitle }}
            open={isCreateSessionOpen}
            onOpenChange={setIsCreateSessionOpen}
          />
        </>
      )}
    </div>
  )
}
