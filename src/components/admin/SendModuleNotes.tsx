'use client'

import React, { useState, useTransition } from 'react'
import { Send, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { triggerNoteDistribution } from '@/lib/actions/whatsapp'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

interface SendModuleNotesProps {
  moduleId: string
  moduleTitle: string
}

export function SendModuleNotes({ moduleId, moduleTitle }: SendModuleNotesProps) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSend() {
    startTransition(async () => {
      const result = await triggerNoteDistribution(moduleId, moduleTitle)
      if (!result.success) {
        toast.error(result.error)
      } else {
        toast.success(`Study notes queued for ${result.data.count} learners`)
        setOpen(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-none shadow-none h-10">
            <Send className="w-4 h-4 mr-2" />
            Distribute Notes via WhatsApp
          </Button>
        }
      />
      <DialogContent className="rounded-none border-slate-200/60 font-sans">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">Distribute Study Notes</DialogTitle>
          <DialogDescription className="text-slate-500">
            This will send a WhatsApp message to all opted-in learners with a link to the study notes for <span className="font-medium text-slate-900">"{moduleTitle}"</span>.
          </DialogDescription>
        </DialogHeader>
        <div className="py-6 border-y border-slate-100 my-4">
          <div className="flex items-start gap-4 text-sm text-slate-600">
            <div className="mt-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p>Only learners who have explicitly opted in to WhatsApp communications will receive this message.</p>
          </div>
        </div>
        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={() => setOpen(false)} 
            disabled={isPending}
            className="rounded-none h-9 border-slate-200 text-slate-600"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSend} 
            disabled={isPending}
            className="rounded-none h-9 bg-slate-900 hover:bg-slate-800 text-white"
          >
            {isPending ? 'Queuing...' : 'Confirm & Send'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
