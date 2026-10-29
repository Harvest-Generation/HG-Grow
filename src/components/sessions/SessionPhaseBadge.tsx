import { cn } from '@/lib/utils'
import { SESSION_PHASE_LABELS, type SessionPhase } from '@/lib/sessions/status'

const STYLES: Record<SessionPhase, string> = {
  upcoming: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-emerald-50 text-emerald-700',
  past: 'bg-slate-100 text-slate-600',
  cancelled: 'bg-rose-50 text-rose-700',
}

export function SessionPhaseBadge({ phase }: { phase: SessionPhase }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-semibold', STYLES[phase])}>
      {SESSION_PHASE_LABELS[phase]}
    </span>
  )
}
