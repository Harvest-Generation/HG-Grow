'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { formatInAppZone } from '@/lib/datetime'
import { CheckCircle2, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { LearnerModule } from '@/lib/actions/learner.actions'

const METHOD_LABELS: Record<string, string> = {
  qr_attendance: 'Session attendance', manual_admin: 'Recorded by an Admin', migration: 'Earlier record', override: 'Override',
}

/**
 * Completed Module. Details (date, Session, Taught by) appear on hover or
 * keyboard focus on desktop, and via the explicit toggle on touch screens.
 */
export function CompletedModuleCard({ module }: { module: LearnerModule }) {
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  const provenance = module.provenance

  return (
    <article className="group relative rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm transition focus-within:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{module.trackTitle ?? 'Track'}</p>
          <h3 className="mt-1 font-bold text-slate-900 leading-snug">
            <Link href={`/learner/modules/${module.id}`} className="hover:text-blue-600 focus-visible:outline-none focus-visible:underline">
              {module.module_code && <span className="mr-1.5 font-mono text-xs text-slate-500">{module.module_code}</span>}
              {module.title}
            </Link>
          </h3>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />Completed
        </span>
      </div>

      <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-controls={detailsId}
        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded">
        Details <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      <dl id={detailsId}
        className={cn('mt-2 space-y-1 text-xs text-slate-600',
          open ? 'block' : 'hidden md:group-hover:block md:group-focus-within:block')}>
        <div className="flex gap-2"><dt className="font-semibold text-slate-700">Completed</dt>
          <dd>{module.completed_at ? formatInAppZone(module.completed_at, 'd MMM yyyy') : '—'}</dd></div>
        {provenance?.sessionTitle && (
          <div className="flex gap-2"><dt className="font-semibold text-slate-700">Session</dt>
            <dd>{provenance.sessionTitle}{provenance.sessionDate ? ` · ${formatInAppZone(provenance.sessionDate, 'd MMM yyyy')}` : ''}</dd></div>
        )}
        {provenance && provenance.teachers.length > 0 && (
          <div className="flex gap-2"><dt className="font-semibold text-slate-700">Taught by</dt><dd>{provenance.teachers.join(', ')}</dd></div>
        )}
        {provenance?.method && !provenance.sessionTitle && (
          <div className="flex gap-2"><dt className="font-semibold text-slate-700">Recorded</dt><dd>{METHOD_LABELS[provenance.method] ?? provenance.method}</dd></div>
        )}
      </dl>
    </article>
  )
}
