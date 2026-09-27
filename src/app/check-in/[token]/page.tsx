import type { Metadata } from 'next'
import { CheckInClient } from './CheckInClient'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Session check-in', referrer: 'no-referrer', robots: { index: false } }

// Unauthenticated visitors are sent to /login?returnTo=/check-in/<token> by the
// proxy and return here after signing in. Check-in itself is a POST (server
// action), never a side effect of rendering this GET page.
export default async function CheckInPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <CheckInClient token={token} />
}
