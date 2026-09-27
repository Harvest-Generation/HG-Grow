export type SessionPhase = 'upcoming' | 'in_progress' | 'past' | 'cancelled'

// Display phase only; check-in validity is decided by the database.
export function sessionPhase(session: { status: string; startsAt: string; endsAt: string }, now = new Date()): SessionPhase {
  if (session.status === 'cancelled') return 'cancelled'
  if (session.status === 'completed' || new Date(session.endsAt) < now) return 'past'
  if (new Date(session.startsAt) > now) return 'upcoming'
  return 'in_progress'
}

export const SESSION_PHASE_LABELS: Record<SessionPhase, string> = {
  upcoming: 'Upcoming', in_progress: 'In progress', past: 'Ended', cancelled: 'Cancelled',
}

export type QrDisplayState = 'active' | 'expired' | 'revoked' | 'none' | 'cancelled' | 'closed'

export function qrDisplayState(
  session: { status: string },
  qr: { expiresAt: string; revokedAt: string | null } | null,
  now = new Date()
): QrDisplayState {
  if (session.status === 'cancelled') return 'cancelled'
  if (session.status === 'completed') return 'closed'
  if (!qr) return 'none'
  if (qr.revokedAt) return 'revoked'
  if (new Date(qr.expiresAt) < now) return 'expired'
  return 'active'
}
