// QR credentials are 256-bit random tokens (base64url, 43 chars). Only their
// SHA-256 hash is stored; the database validates everything else.
export const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function isWellFormedQrToken(token: unknown): token is string {
  return typeof token === 'string' && QR_TOKEN_PATTERN.test(token)
}

export function checkInPath(token: string) {
  return `/check-in/${token}`
}

export type ScannedQr =
  | { kind: 'check-in'; path: string }
  | { kind: 'legacy' }
  | { kind: 'unrecognized' }

// Accepts a scanned URL from any host but only ever navigates to the local
// check-in route, so a malicious QR cannot redirect the learner elsewhere.
export function parseScannedQr(text: string): ScannedQr {
  let url: URL
  try {
    url = new URL(text.trim(), 'http://scan.invalid')
  } catch {
    return { kind: 'unrecognized' }
  }
  const match = /^\/check-in\/([^/]+)\/?$/.exec(url.pathname)
  if (match && isWellFormedQrToken(match[1])) return { kind: 'check-in', path: checkInPath(match[1]) }
  if (url.pathname === '/enroll' && url.searchParams.has('eventId')) return { kind: 'legacy' }
  return { kind: 'unrecognized' }
}

export const SCAN_SUCCESS_RESULTS = ['completed', 'already_attended', 'attended_previously_completed'] as const
export const SCAN_FAILURE_RESULTS = ['unauthenticated', 'inactive_account', 'role_not_allowed', 'invalid_token',
  'revoked_token', 'expired_token', 'session_not_open', 'session_closed', 'session_cancelled',
  'session_unavailable', 'module_unavailable', 'teacher_cannot_attend'] as const
export type ScanSuccessResult = typeof SCAN_SUCCESS_RESULTS[number]
export type ScanFailureResult = typeof SCAN_FAILURE_RESULTS[number] | 'error'

export function isScanSuccess(result: string): result is ScanSuccessResult {
  return (SCAN_SUCCESS_RESULTS as readonly string[]).includes(result)
}

export const SCAN_FAILURE_MESSAGES: Record<ScanFailureResult, { title: string; message: string }> = {
  unauthenticated: { title: 'Sign in required', message: 'Please sign in to check in to this session.' },
  inactive_account: { title: 'Account inactive', message: 'Your account is inactive. Please contact an administrator.' },
  role_not_allowed: { title: 'Check-in unavailable', message: 'This account cannot check in as a learner.' },
  invalid_token: { title: 'Invalid QR code', message: 'This QR code is not recognised. Please scan the code on the teacher\'s screen.' },
  revoked_token: { title: 'QR code replaced', message: 'This QR code is no longer valid. Please scan the latest code on the teacher\'s screen.' },
  expired_token: { title: 'QR code expired', message: 'This QR code has expired. Ask your teacher to display a new one.' },
  session_not_open: { title: 'Session not open yet', message: 'Check-in opens 30 minutes before the session starts.' },
  session_closed: { title: 'Session has ended', message: 'Check-in for this session has closed.' },
  session_cancelled: { title: 'Session cancelled', message: 'This session has been cancelled.' },
  session_unavailable: { title: 'Session unavailable', message: 'This session is no longer available.' },
  module_unavailable: { title: 'Module unavailable', message: 'The module for this session is not available.' },
  teacher_cannot_attend: { title: 'You are teaching this session', message: 'Session teachers cannot check in to their own session.' },
  error: { title: 'Check-in failed', message: 'Something went wrong. Please try scanning again.' },
}
