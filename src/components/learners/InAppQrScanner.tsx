'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { QrCode, X, Loader2 } from 'lucide-react'
import { Scanner } from '@yudiel/react-qr-scanner'
import { useRouter } from 'next/navigation'

export function InAppQrScanner() {
  const [open, setOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const router = useRouter()

  function handleScan(text: string) {
    if (isProcessing) return
    
    // We expect a URL like: https://lms.harvestgen.org/enroll?eventId=123
    try {
      const url = new URL(text)
      const eventId = url.searchParams.get('eventId')
      
      if (eventId) {
        setIsProcessing(true)
        // Redirect to the enroll route which handles the logic
        router.push(`/enroll?eventId=${eventId}`)
      }
    } catch (e) {
      // Ignore invalid QR codes quietly
    }
  }

  return (
    <>
      <Button 
        onClick={() => setOpen(true)}
        className="w-full sm:w-auto h-12 px-6 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-lg shadow-indigo-600/20 transition-all hover:scale-105 hover:-translate-y-0.5 active:scale-95"
      >
        <QrCode className="w-5 h-5 mr-2" />
        Join Session
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border-slate-100">
          <div className="bg-slate-50 p-6 border-b border-slate-100 flex justify-between items-center">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold tracking-tighter text-slate-900 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-indigo-600" />
                Scan QR Code
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-500 font-medium">
                Point your camera at the teacher's screen to join.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-6 relative bg-black aspect-square flex items-center justify-center">
            {isProcessing ? (
              <div className="flex flex-col items-center gap-4 text-white z-10">
                <Loader2 className="w-10 h-10 animate-spin text-indigo-400" />
                <p className="font-bold tracking-tight">Joining session...</p>
              </div>
            ) : (
              <div className="w-full h-full rounded-xl overflow-hidden relative">
                <Scanner
                  onScan={(result) => handleScan(result[0].rawValue)}
                  allowMultiple={true}
                  scanDelay={500}
                />
                {/* Target reticle overlay */}
                <div className="absolute inset-0 pointer-events-none border-[40px] border-black/40">
                  <div className="w-full h-full border-2 border-dashed border-white/50 rounded-2xl" />
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
