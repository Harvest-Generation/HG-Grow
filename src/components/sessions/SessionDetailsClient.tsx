'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { formatInAppZone } from '@/lib/datetime'
import { toast } from 'sonner'
import { ArrowLeft, Calendar, CheckCircle2, Edit2, QrCode, Ban, Users, Flag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ModuleEnrollmentsTable } from '@/components/admin/ModuleEnrollmentsTable'
import { closeSession, issueSessionQr, revokeSessionQr, type IssuedQr, type SessionDetails } from '@/lib/actions/sessions.actions'
import { qrDisplayState, sessionPhase } from '@/lib/sessions/status'
import { AddSessionAttendeesDialog } from './AddSessionAttendeesDialog'
import { SessionFormDialog } from './SessionFormDialog'
import { SessionPhaseBadge } from './SessionPhaseBadge'
import { SessionQrDisplay } from './SessionQrDisplay'

const QR_LABELS = {
  active: 'QR active', expired: 'QR expired', revoked: 'QR revoked', none: 'No QR generated',
  cancelled: 'Session cancelled', closed: 'Session ended',
} as const

type Props = {
  session: SessionDetails
  currentUserId: string
  /** Super Admins open learner profiles under /admin/users; other Admins under /admin/learners. */
  viewerIsSuperAdmin: boolean
  availableLearners: { id: string; full_name: string | null; email: string }[]
}

export function SessionDetailsClient({ session, currentUserId, viewerIsSuperAdmin, availableLearners }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [issued, setIssued] = useState<IssuedQr | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [confirmClose, setConfirmClose] = useState<'completed' | 'cancelled' | null>(null)
  const phase = sessionPhase(session)
  const isClosed = session.status === 'cancelled' || session.status === 'completed'
  const qrState = qrDisplayState(session, session.qr)

  function displayQr() {
    startTransition(async () => {
      const result = await issueSessionQr(session.id)
      if (!result.success) return void toast.error(result.error)
      setIssued(result.data)
      router.refresh()
    })
  }

  function revokeQr() {
    startTransition(async () => {
      const result = await revokeSessionQr(session.id)
      if (!result.success) return void toast.error(result.error)
      toast.success(result.data.revoked ? 'QR revoked' : 'No active QR to revoke')
      router.refresh()
    })
  }

  function close(status: 'completed' | 'cancelled') {
    startTransition(async () => {
      const result = await closeSession(session.id, status)
      if (!result.success) return void toast.error(result.error)
      toast.success(status === 'cancelled' ? 'Session cancelled' : 'Session ended')
      setConfirmClose(null)
      setIssued(null)
      router.refresh()
    })
  }

  const attendeeIds = new Set(session.attendees.map(attendee => attendee.learnerId))
  const learnersForTable = session.attendees.map(attendee => ({
    id: attendee.learnerId, full_name: attendee.fullName, email: attendee.email, status: attendee.moduleStatus,
  }))

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/sessions" className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Sessions
        </Link>
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm shrink-0">
              <Calendar className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{session.title}</h1>
                <SessionPhaseBadge phase={phase} />
              </div>
              <p className="text-sm text-slate-700">
                {session.moduleCode && <span className="font-mono text-slate-500 mr-2">{session.moduleCode}</span>}
                {session.moduleTitle}
              </p>
              <p className="text-sm text-slate-600">
                {formatInAppZone(session.startsAt, 'EEE d MMM yyyy, HH:mm')} – {formatInAppZone(session.endsAt, 'HH:mm')}
              </p>
              <p className="text-sm text-slate-600">
                Taught by {session.teachers.map(teacher => teacher.fullName || 'Admin').join(', ')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {session.canManage && !isClosed && (
              <>
                <Button onClick={displayQr} disabled={isPending} className="rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                  <QrCode className="w-4 h-4 mr-2" />Display QR
                </Button>
                <Button variant="outline" onClick={() => setIsEditOpen(true)} disabled={isPending} className="rounded-full">
                  <Edit2 className="w-4 h-4 mr-2" />Edit
                </Button>
                <Button variant="outline" onClick={() => setConfirmClose('completed')} disabled={isPending} className="rounded-full">
                  <Flag className="w-4 h-4 mr-2" />End Session
                </Button>
                <Button variant="outline" onClick={() => setConfirmClose('cancelled')} disabled={isPending} className="rounded-full text-rose-600 border-rose-200 hover:bg-rose-50">
                  <Ban className="w-4 h-4 mr-2" />Cancel Session
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Attendees</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1 flex items-center gap-2"><Users className="w-6 h-6 text-indigo-500" />{session.attendeeCount}</p>
        </div>
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Completions from this session</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1 flex items-center gap-2"><CheckCircle2 className="w-6 h-6 text-emerald-500" />{session.completionCount}</p>
        </div>
        <div className="bg-white border rounded-xl p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Check-in QR</p>
          <p className="text-lg font-bold text-slate-900 mt-2">{session.canManage ? QR_LABELS[qrState] : 'Managed by the session host'}</p>
          {session.canManage && session.qr && qrState === 'active' && (
            <div className="flex items-center justify-between gap-2 mt-1">
              <p className="text-xs text-slate-500">Expires {formatInAppZone(session.qr.expiresAt, 'd MMM, HH:mm')}</p>
              <Button variant="ghost" size="sm" onClick={revokeQr} disabled={isPending} className="text-rose-600 hover:bg-rose-50 h-7">Revoke</Button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" />
            Attendees ({session.attendees.length})
          </h2>
          {session.canManage && session.status !== 'cancelled' && (
            <AddSessionAttendeesDialog
              sessionId={session.id}
              availableLearners={availableLearners.filter(learner => !attendeeIds.has(learner.id))}
            />
          )}
        </div>
        {session.attendees.length === 0 ? (
          <div className="p-12 text-center text-slate-500">No learners have checked in yet.</div>
        ) : (
          <ModuleEnrollmentsTable moduleId={session.moduleId} learners={learnersForTable} basePath={viewerIsSuperAdmin ? '/admin' : '/staff'} readOnly={!session.canOverride} />
        )}
      </div>

      {issued && (
        <SessionQrDisplay
          session={session}
          issued={issued}
          busy={isPending}
          onClose={() => setIssued(null)}
          onRegenerate={displayQr}
          onRevoke={revokeQr}
        />
      )}

      <SessionFormDialog open={isEditOpen} onOpenChange={setIsEditOpen} currentUserId={currentUserId} session={session} />

      <Dialog open={confirmClose !== null} onOpenChange={open => !open && setConfirmClose(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmClose === 'cancelled' ? 'Cancel this session?' : 'End this session?'}</DialogTitle>
            <DialogDescription>
              Check-in closes and every QR code for this session stops working. Recorded attendance and completions are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmClose(null)} disabled={isPending}>Keep Session</Button>
            <Button
              variant={confirmClose === 'cancelled' ? 'destructive' : 'default'}
              onClick={() => confirmClose && close(confirmClose)}
              disabled={isPending}
            >
              {confirmClose === 'cancelled' ? 'Cancel Session' : 'End Session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
