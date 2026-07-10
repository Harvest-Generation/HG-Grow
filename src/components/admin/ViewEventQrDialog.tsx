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
  endDate?: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ViewEventQrDialog({ eventId, eventName, moduleTitle, endDate, open, onOpenChange }: ViewEventQrDialogProps) {
  const [generatedLink, setGeneratedLink] = useState('')

  useEffect(() => {
    if (eventId) {
      setGeneratedLink(`${window.location.origin}/enroll?eventId=${eventId}`)
    }
  }, [eventId])

  const hasEnded = endDate ? new Date(endDate) < new Date() : false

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
              {hasEnded 
                ? `This event ended on ${endDate ? new Date(endDate).toLocaleDateString() : 'a past date'}.`
                : `Share this code to let learners join ${eventName}.`
              }
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6">
          {hasEnded ? (
            <div className="text-center py-10 space-y-4">
              <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                <QrCode className="w-8 h-8 opacity-50" />
              </div>
              <p className="text-slate-600 font-medium">This event is now closed.</p>
              <Button onClick={() => onOpenChange(false)} className="rounded-full bg-slate-900 text-white hover:bg-slate-800">
                Close
              </Button>
            </div>
          ) : (
            <EventQrPoster 
              eventName={eventName}
              moduleTitle={moduleTitle}
              generatedLink={generatedLink}
              onDone={() => onOpenChange(false)}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
