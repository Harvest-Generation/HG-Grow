import { notFound } from 'next/navigation'
import { requireSessionManager } from '@/lib/auth/authorization'
import { isSuperAdmin } from '@/lib/auth/roles'
import { getAttendanceCandidates, getSessionDetails } from '@/lib/actions/sessions.actions'
import { SessionDetailsClient } from '@/components/sessions/SessionDetailsClient'

export const dynamic = 'force-dynamic'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function AdminSessionDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuidPattern.test(id)) notFound()
  const { user } = await requireSessionManager(id).catch(() => notFound())

  const [session, availableLearners] = await Promise.all([getSessionDetails(id), getAttendanceCandidates(id)])
  if (!session) notFound()

  return <SessionDetailsClient session={session} currentUserId={user.id} viewerIsSuperAdmin={isSuperAdmin(user.role)} availableLearners={availableLearners} />
}
