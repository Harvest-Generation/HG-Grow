'use client'

import { useState, useTransition } from 'react'
import { MoreHorizontal, Trash2, Edit, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UploadPdfDialog } from './UploadPdfDialog'
import { deleteModule } from '@/lib/actions/modules'
import { toast } from 'sonner'
import Link from 'next/link'

interface ModuleRowActionsProps {
  moduleId: string
  moduleTitle: string
  currentVersion: number
}

export function ModuleRowActions({ moduleId, moduleTitle, currentVersion }: ModuleRowActionsProps) {
  const [isUploadPdfOpen, setIsUploadPdfOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    if (!confirm(`Are you sure you want to delete "${moduleTitle}"?`)) return

    startTransition(async () => {
      const result = await deleteModule(moduleId)
      if (result.success) {
        toast.success('Module deleted successfully')
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 rounded-none hover:bg-slate-50 border-none shadow-none">
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="bg-white border border-slate-200/60 rounded-none shadow-md min-w-[160px]">
          <DropdownMenuLabel className="font-serif text-[10px] uppercase tracking-widest text-slate-400 px-3 py-2">Actions</DropdownMenuLabel>
          
          <DropdownMenuItem 
            render={<Link href={`/admin/modules/${moduleId}`} />}
            className="rounded-none text-xs cursor-pointer focus:bg-slate-50 px-3 py-2"
          >
            <Edit className="w-3.5 h-3.5 mr-2 text-slate-400" />
            Edit Module
          </DropdownMenuItem>

          <DropdownMenuItem 
            className="rounded-none text-xs cursor-pointer focus:bg-slate-50 px-3 py-2"
            onClick={() => setIsUploadPdfOpen(true)}
          >
            <UploadCloud className="w-3.5 h-3.5 mr-2 text-slate-400" />
            Upload New PDF
          </DropdownMenuItem>

          <DropdownMenuSeparator className="bg-slate-100 my-1" />
          
          <DropdownMenuItem 
            className="text-red-600 rounded-none text-xs cursor-pointer focus:bg-slate-50 focus:text-red-700 px-3 py-2"
            onClick={handleDelete}
            disabled={isPending}
          >
            <Trash2 className="w-3.5 h-3.5 mr-2" />
            Delete Module
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <UploadPdfDialog
        moduleId={moduleId}
        moduleTitle={moduleTitle}
        currentVersion={currentVersion}
        open={isUploadPdfOpen}
        onOpenChange={setIsUploadPdfOpen}
      />
    </>
  )
}
