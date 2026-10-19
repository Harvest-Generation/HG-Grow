'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { formatInAppZone } from '@/lib/datetime'
import { AlertCircle, CheckCircle2, Loader2, BookOpen, LogIn } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { scanSessionQr, type ScanOutcome } from '@/lib/actions/sessions.actions'
import { checkInPath, SCAN_FAILURE_MESSAGES } from '@/lib/sessions/qr'

const SUCCESS_TITLES = {
  completed: 'Completed',
  already_attended: 'Already checked in',
  attended_previously_completed: 'Attendance recorded',
} as const

export function CheckInClient({ token }: { token: string }) {
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null)
  const started = useRef(false)

  useEffect(() => {
    // The server call is idempotent; the ref only avoids a redundant request.
    if (started.current) return
    started.current = true
    scanSessionQr(token)
      .then(setOutcome)
      .catch(() => setOutcome({ ok: false, result: 'error' }))
  }, [token])

  if (!outcome) {
    return (
      <Shell>
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mx-auto" />
        <p className="font-medium text-slate-600">Checking you in…</p>
      </Shell>
    )
  }

  if (!outcome.ok) {
    const copy = SCAN_FAILURE_MESSAGES[outcome.result]
    return (
      <Shell>
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{copy.title}</h1>
        <p className="text-slate-500">{copy.message}</p>
        {outcome.result === 'unauthenticated' ? (
          <Button render={<Link href={`/login?returnTo=${encodeURIComponent(checkInPath(token))}`} />} className="rounded-full">
            <LogIn className="w-4 h-4 mr-2" />Sign in
          </Button>
        ) : (
          <Button variant="outline" render={<Link href="/learner" />} className="rounded-full">Go to my learning</Button>
        )}
      </Shell>
    )
  }

  const { data } = outcome
  return (
    <Shell>
      <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
      <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{SUCCESS_TITLES[data.result]}</h1>
      {data.result === 'attended_previously_completed' && (
        <p className="text-sm text-slate-500">You had already completed this module. Your attendance for this session is recorded.</p>
      )}
      <div className="text-left bg-slate-50 border border-slate-100 rounded-2xl p-5 space-y-2">
        <p className="text-lg font-bold text-slate-900">
          {data.module.moduleCode && <span className="font-mono mr-2">{data.module.moduleCode} —</span>}{data.module.title}
        </p>
        <p className="text-sm text-slate-600"><span className="font-semibold">Session:</span> {data.session.title}</p>
        <p className="text-sm text-slate-600"><span className="font-semibold">Date:</span> {formatInAppZone(data.session.startsAt, 'd MMM yyyy')} – {formatInAppZone(data.session.endsAt, 'd MMM yyyy')}</p>
        {data.teachers.length > 0 && (
          <p className="text-sm text-slate-600"><span className="font-semibold">Taught by:</span> {data.teachers.join(', ')}</p>
        )}
      </div>
      {data.notesUnlocked && (
        <div className="space-y-3">
          <p className="text-sm font-bold text-emerald-700 uppercase tracking-wider">Study Notes Unlocked</p>
          <Button render={<Link href={`/learner/modules/${data.module.id}`} />} className="w-full rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-12">
            <BookOpen className="w-4 h-4 mr-2" />View Notes
          </Button>
        </div>
      )}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 max-w-md w-full text-center space-y-4">
        {children}
      </div>
    </div>
  )
}
