import { cn } from '@/lib/utils'
import { SESSION_PHASE_LABELS, type SessionPhase } from '@/lib/sessions/status'

const STYLES: Record<SessionPhase, string> = {
  upcoming: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  in_progress: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  past: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-100',
}

export function SessionPhaseBadge({ phase }: { phase: SessionPhase }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-semibold border', STYLES[phase])}>
      {SESSION_PHASE_LABELS[phase]}
    </span>
  )
}
