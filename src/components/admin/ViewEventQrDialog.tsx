'use client'

import { useState, useRef, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QrCode } from 'lucide-react'
import { EventQrPoster } from '@/components/admin/EventQrPoster'

interface ViewEventQrDialogProps {
  eventId: string | null
  eventName: string
  moduleTitle: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ViewEventQrDialog({ eventId, eventName, moduleTitle, open, onOpenChange }: ViewEventQrDialogProps) {
  const [generatedLink, setGeneratedLink] = useState('')

  useEffect(() => {
    if (eventId) {
      setGeneratedLink(`${window.location.origin}/enroll?eventId=${eventId}`)
    }
  }, [eventId])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border-slate-100">
        <div className="bg-slate-50 p-6 border-b border-slate-100">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold tracking-tighter text-slate-900 flex items-center gap-3">
              <QrCode className="w-6 h-6 text-indigo-600" />
              Event QR Code
            </DialogTitle>
            <DialogDescription className="text-slate-500 font-medium">
              Share this code to let learners join <strong>{eventName}</strong>.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6">
          <EventQrPoster 
            eventName={eventName}
            moduleTitle={moduleTitle}
            generatedLink={generatedLink}
            onDone={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
