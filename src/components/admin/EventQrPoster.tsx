'use client'

import { useRef, useState } from 'react'
import { QrCode, Copy, CheckCircle2, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import QRCode from 'react-qr-code'
import { toPng } from 'html-to-image'
import { toast } from 'sonner'

interface EventQrPosterProps {
  eventName: string
  moduleTitle: string
  generatedLink: string
  onDone?: () => void
}

export function EventQrPoster({ eventName, moduleTitle, generatedLink, onDone }: EventQrPosterProps) {
  const [copied, setCopied] = useState(false)
  const posterRef = useRef<HTMLDivElement>(null)

  function handleCopy() {
    if (!generatedLink) return
    navigator.clipboard.writeText(generatedLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success('Link copied to clipboard')
  }

  async function handleDownloadPoster() {
    if (!posterRef.current) return
    try {
      const dataUrl = await toPng(posterRef.current, {
        cacheBust: true,
        quality: 1.0,
        pixelRatio: 3,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left'
        }
      })
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `Event_${eventName.replace(/\s+/g, '_')}_QR.png`
      link.click()
      toast.success('Poster downloaded successfully!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to download poster')
    }
  }

  return (
    <div className="flex flex-col items-center space-y-6 animate-in fade-in zoom-in duration-300">
      
      {/* Hidden High-Res Poster for Downloading */}
      <div className="absolute left-[-9999px] top-[-9999px]">
        <div 
          ref={posterRef} 
          className="w-[800px] h-[1000px] p-12 flex flex-col items-center justify-between font-sans relative overflow-hidden"
          style={{ backgroundColor: '#0f172a' }}
        >
          <div 
            className="absolute inset-0 pointer-events-none" 
            style={{ background: 'radial-gradient(ellipse at top, rgba(49, 46, 129, 0.4), #0f172a, #000000)' }}
          ></div>
          
          <div className="z-10 text-center w-full mt-12">
            <h1 className="text-6xl font-extrabold tracking-tight mb-6" style={{ color: '#ffffff' }}>{moduleTitle}</h1>
            <div 
              className="inline-block px-8 py-3 rounded-full text-3xl font-semibold border"
              style={{ 
                backgroundColor: 'rgba(99, 102, 241, 0.2)', 
                borderColor: 'rgba(99, 102, 241, 0.3)', 
                color: '#c7d2fe' 
              }}
            >
              {eventName}
            </div>
          </div>

          <div 
            className="z-10 p-12 rounded-3xl flex flex-col items-center gap-6 my-auto"
            style={{ backgroundColor: '#ffffff', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}
          >
            <QRCode value={generatedLink || ''} size={400} />
            <p className="text-3xl font-bold tracking-tight" style={{ color: '#1e293b' }}>Scan to Join</p>
          </div>

          <div className="z-10 text-2xl font-medium mb-8 text-center flex flex-col gap-2" style={{ color: '#94a3b8' }}>
            <span>Or visit the link manually:</span>
            <span className="font-mono" style={{ color: '#ffffff' }}>{generatedLink}</span>
          </div>
        </div>
      </div>

      {/* Visible UI Preview */}
      <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden w-full max-w-[280px]">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 to-slate-50 opacity-50" />
        <div className="relative z-10 flex flex-col items-center">
          <p className="text-xs font-bold text-indigo-600 mb-3 text-center uppercase tracking-wider">{eventName}</p>
          <QRCode value={generatedLink} size={200} className="w-full h-auto" />
        </div>
      </div>
      
      <div className="text-center space-y-1 w-full">
        <p className="text-sm font-bold text-slate-900 tracking-tight">Ready to Share</p>
        <p className="text-xs text-slate-500 mb-4">Print the poster or copy the direct link.</p>
        
        <div className="flex items-center gap-2 w-full mt-2">
          <Input 
            readOnly 
            value={generatedLink} 
            className="h-10 text-xs font-mono bg-slate-50 border-slate-200 truncate rounded-lg" 
          />
          <Button 
            type="button"
            variant="outline" 
            size="icon" 
            className="h-10 w-10 shrink-0 rounded-lg" 
            onClick={handleCopy}
            title="Copy Link"
          >
            {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </Button>
          <Button 
            type="button"
            variant="outline" 
            size="icon" 
            className="h-10 w-10 shrink-0 rounded-lg text-indigo-600 border-indigo-200 hover:bg-indigo-50" 
            onClick={handleDownloadPoster}
            title="Download Poster"
          >
            <Download className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {onDone && (
        <Button onClick={onDone} className="w-full h-12 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold">
          Done
        </Button>
      )}
    </div>
  )
}
