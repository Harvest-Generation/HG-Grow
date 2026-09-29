'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { QrCode, X, Loader2 } from 'lucide-react'
import { Scanner } from '@yudiel/react-qr-scanner'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { parseScannedQr } from '@/lib/sessions/qr'
import { cn } from '@/lib/utils'

/**
 * Camera check-in. `variant="compact"` is the small trigger used on locked
 * Module cards; any session QR works, and the check-in page reports the result.
 */
export function InAppQrScanner({ variant = 'default', label = 'Check In', className, description }: {
  variant?: 'default' | 'compact'
  label?: string
  className?: string
  /** Replaces the dialog's default instructions, e.g. to name the Module being unlocked. */
  description?: string
} = {}) {
  const [open, setOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const router = useRouter()

  function handleScan(text: string) {
    if (isProcessing) return
    const scanned = parseScannedQr(text)
    if (scanned.kind === 'check-in') {
      setIsProcessing(true)
      // Always an internal route: a foreign QR cannot navigate the learner away.
      router.push(scanned.path)
    } else if (scanned.kind === 'legacy') {
      toast.error('This is an old QR code. Please scan the check-in code displayed at the session.')
    }
    // Other codes are ignored quietly so scanning continues.
  }

  return (
    <>
      {variant === 'compact' ? (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className={cn('h-9 whitespace-nowrap rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700', className)}
        >
          <QrCode className="w-4 h-4 mr-1.5" aria-hidden="true" />
          {label}
        </Button>
      ) : (
        <Button
          onClick={() => setOpen(true)}
          className={cn('w-full sm:w-auto h-12 px-6 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm transition-colors', className)}
        >
          <QrCode className="w-5 h-5 mr-2" aria-hidden="true" />
          {label}
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white rounded-3xl shadow-2xl border-slate-100">
          <div className="bg-slate-50 p-6 border-b border-slate-100 flex justify-between items-center">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold tracking-tighter text-slate-900 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-indigo-600" />
                Scan QR Code
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-500 font-medium">
                {description ?? 'Point your camera at the session QR code to check in.'}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="relative bg-black w-full overflow-hidden flex items-center justify-center aspect-square md:aspect-[4/3]">
            {isProcessing ? (
              <div className="flex flex-col items-center gap-4 text-white z-10">
                <Loader2 className="w-10 h-10 animate-spin text-indigo-400" />
                <p className="font-bold tracking-tight">Checking in...</p>
              </div>
            ) : (
              <div className="w-full h-full relative">
                <Scanner
                  onScan={(result) => handleScan(result[0].rawValue)}
                  allowMultiple={true}
                  scanDelay={500}
                  styles={{ container: { width: '100%', height: '100%' } }}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
