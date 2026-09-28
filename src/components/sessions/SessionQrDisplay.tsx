'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'react-qr-code'
import { formatDistanceToNowStrict } from 'date-fns'
import { formatInAppZone } from '@/lib/datetime'
import { X, Maximize, RefreshCw, Ban, Users, CheckCircle2, Copy, Check, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { getSessionLiveStats, type IssuedQr, type SessionLiveStats } from '@/lib/actions/sessions.actions'
import { qrDisplayState, type QrDisplayState } from '@/lib/sessions/status'

interface SessionQrDisplayProps {
  session: { id: string; title: string; moduleTitle: string; moduleCode: string | null }
  issued: IssuedQr
  onClose: () => void
  onRegenerate: () => void
  onRevoke: () => void
  busy: boolean
}

const STATE_COPY: Record<Exclude<QrDisplayState, 'active'>, { title: string; message: string }> = {
  expired: { title: 'QR expired', message: 'The check-in window has ended.' },
  revoked: { title: 'QR revoked', message: 'This code no longer works. Generate a new QR to continue check-in.' },
  none: { title: 'No QR', message: 'Generate a QR code to start check-in.' },
  cancelled: { title: 'Session cancelled', message: 'Check-in is closed for this session.' },
  closed: { title: 'Session ended', message: 'Check-in is closed for this session.' },
}

export function SessionQrDisplay({ session, issued, onClose, onRegenerate, onRevoke, busy }: SessionQrDisplayProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [stats, setStats] = useState<SessionLiveStats | null>(null)
  const [now, setNow] = useState(() => new Date())
  const url = `${window.location.origin}${issued.checkInPath}`
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function') }, [])
  const moduleLabel = `${session.moduleCode ? `${session.moduleCode} ` : ''}${session.moduleTitle}`

  async function copyLink() {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(url)
      else {
        // Fallback for non-secure contexts (e.g. a LAN address during testing).
        const field = document.createElement('textarea')
        field.value = url
        field.setAttribute('readonly', '')
        field.style.position = 'fixed'
        field.style.opacity = '0'
        document.body.appendChild(field)
        field.select()
        const ok = document.execCommand('copy')
        field.remove()
        if (!ok) throw new Error('copy failed')
      }
      setCopied(true)
      toast.success('Check-in link copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy the link. Please copy it manually.')
    }
  }

  // Opens the device share sheet (WhatsApp, Messages, etc. on iOS and Android).
  async function shareLink() {
    try {
      await navigator.share({ title: `Check in: ${session.title}`, text: `Check in to ${session.title} (${moduleLabel}):`, url })
    } catch (error) {
      if ((error as DOMException)?.name !== 'AbortError') copyLink()
    }
  }

  // Attendee count and QR state refresh every few seconds.
  useEffect(() => {
    let active = true
    async function refresh() {
      const result = await getSessionLiveStats(session.id)
      if (active && result.success) setStats(result.data)
    }
    refresh()
    const poll = setInterval(refresh, 5000)
    const clock = setInterval(() => setNow(new Date()), 1000)
    return () => { active = false; clearInterval(poll); clearInterval(clock) }
  }, [session.id, issued.tokenId])

  // A newer token issued elsewhere (e.g. another screen) revokes this one.
  const latest = stats?.qr
  const displayed = !latest ? { expiresAt: issued.expiresAt, revokedAt: null }
    : latest.tokenId === issued.tokenId ? latest
      : { expiresAt: issued.expiresAt, revokedAt: latest.validFrom }
  const state = qrDisplayState({ status: stats?.status ?? 'active' }, displayed, now)

  function enterFullscreen() {
    containerRef.current?.requestFullscreen?.().catch(() => undefined)
  }

  // Portalled to <body> so the overlay covers the app header (the page content
  // area is its own stacking context, which kept the mobile header on top).
  return createPortal(
    <div ref={containerRef} className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Session QR code">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 sm:p-6">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <span className="inline-flex items-center gap-1.5"><Users className="w-4 h-4" />{stats?.attendeeCount ?? '—'} checked in</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300"><CheckCircle2 className="w-4 h-4" />{stats?.completionCount ?? '—'} completed</span>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="sm" onClick={enterFullscreen} aria-label="Fullscreen" className="text-slate-300 hover:text-white hover:bg-white/10">
            <Maximize className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Fullscreen</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={onRegenerate} disabled={busy} aria-label="Regenerate QR" className="text-slate-300 hover:text-white hover:bg-white/10">
            <RefreshCw className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Regenerate</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={onRevoke} disabled={busy || state !== 'active'} aria-label="Revoke QR" className="text-rose-300 hover:text-rose-100 hover:bg-rose-500/20">
            <Ban className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Revoke</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-slate-300 hover:text-white hover:bg-white/10" aria-label="Close QR display">
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center gap-5 sm:gap-8 px-6 pb-8 sm:pb-10 text-center">
        <div className="space-y-3">
          <p className="text-lg sm:text-2xl font-semibold text-indigo-200">
            {session.moduleCode && <span className="font-mono mr-2">{session.moduleCode}</span>}{session.moduleTitle}
          </p>
          <h1 className="text-2xl sm:text-5xl font-extrabold tracking-tight text-white">{session.title}</h1>
        </div>

        {state === 'active' ? (
          <>
            <div className="bg-white p-4 sm:p-8 rounded-3xl shadow-2xl">
              <QRCode value={url} size={512} className="w-[min(64vw,44vh)] sm:w-[min(70vw,60vh)] h-auto" />
            </div>
            <div className="space-y-1">
              <p className="text-xl sm:text-2xl font-bold">Scan to check in</p>
              <p className="text-sm text-slate-400">
                QR active · expires {formatInAppZone(issued.expiresAt, 'HH:mm')} ({formatDistanceToNowStrict(new Date(issued.expiresAt), { addSuffix: true })})
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="ghost" onClick={copyLink} className="h-10 rounded-full border border-white/20 px-4 text-white hover:bg-white/10 hover:text-white">
                {copied ? <Check className="w-4 h-4 mr-2 text-emerald-300" /> : <Copy className="w-4 h-4 mr-2" />}
                {copied ? 'Copied' : 'Copy link'}
              </Button>
              {canShare && (
                <Button onClick={shareLink} className="h-10 rounded-full bg-white px-4 text-slate-900 hover:bg-slate-200">
                  <Share2 className="w-4 h-4 mr-2" />Share
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="max-w-md space-y-3 bg-white/5 border border-white/10 rounded-3xl p-10">
            <p className="text-3xl font-bold">{STATE_COPY[state].title}</p>
            <p className="text-slate-300">{STATE_COPY[state].message}</p>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
