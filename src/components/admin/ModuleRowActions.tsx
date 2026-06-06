'use client'

import React, { useState, useTransition } from 'react'
import { MoreHorizontal, Trash2, Edit, FileDown, UploadCloud, Eye, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup
} from '@/components/ui/dropdown-menu'
import { UploadPdfDialog } from './UploadPdfDialog'
import { deleteModule } from '@/lib/actions/modules'
import { toast } from 'sonner'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface ModuleRowActionsProps {
  moduleId: string
  moduleTitle: string
  currentVersion: number
}

export function ModuleRowActions({ moduleId, moduleTitle, currentVersion }: ModuleRowActionsProps) {
  const [isUploadPdfOpen, setIsUploadPdfOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    if (!confirm(`Confirm removal of "${moduleTitle}"?`)) return

    startTransition(async () => {
      const result = await deleteModule(moduleId)
      if (result.success) {
        toast.success('Module archived')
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
            <Button variant="ghost" size="icon" className="h-10 w-10 text-slate-300 hover:text-primary transition-all duration-300 border-none shadow-none">
              <MoreHorizontal className="w-5 h-5" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="bg-white border border-slate-100 rounded-none shadow-premium min-w-[220px] p-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <DropdownMenuGroup className="space-y-1">
            <div className="px-4 py-3 border-b border-slate-50 mb-2">
               <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.3em]">Module Authority</p>
            </div>
            
            <DropdownMenuItem 
              render={<Link href={`/admin/modules/${moduleId}`} />}
              className="rounded-none text-[13px] cursor-pointer hover:bg-slate-50 px-4 py-3 flex items-center justify-between group/item font-serif italic"
            >
              <div className="flex items-center gap-3 text-primary">
                 <Eye className="w-4 h-4 opacity-40 group-hover/item:opacity-100 transition-opacity" />
                 Open Console
              </div>
              <ChevronRight className="w-3 h-3 opacity-0 group-hover/item:opacity-100 transition-all -translate-x-2 group-hover/item:translate-x-0" />
            </DropdownMenuItem>

            <DropdownMenuItem 
              className="rounded-none text-[13px] cursor-pointer hover:bg-slate-50 px-4 py-3 flex items-center justify-between group/item font-serif italic"
              onClick={() => setIsUploadPdfOpen(true)}
            >
              <div className="flex items-center gap-3 text-primary">
                 <UploadCloud className="w-4 h-4 opacity-40 group-hover/item:opacity-100 transition-opacity" />
                 Replace Manuscript
              </div>
              <ChevronRight className="w-3 h-3 opacity-0 group-hover/item:opacity-100 transition-all -translate-x-2 group-hover/item:translate-x-0" />
            </DropdownMenuItem>

            <DropdownMenuSeparator className="bg-slate-50 my-2" />
            
            <DropdownMenuItem 
              className="text-red-500 rounded-none text-[13px] cursor-pointer hover:bg-red-50/50 px-4 py-3 flex items-center gap-3 font-serif italic"
              onClick={handleDelete}
              disabled={isPending}
            >
              <Trash2 className="w-4 h-4 opacity-40" />
              Archive Study
            </DropdownMenuItem>
          </DropdownMenuGroup>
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
