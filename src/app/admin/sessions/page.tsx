import { requirePermission } from '@/lib/auth/authorization'
import { listSessions } from '@/lib/actions/sessions.actions'
import { SessionsTable } from '@/components/sessions/SessionsTable'

export const dynamic = 'force-dynamic'

export default async function AdminSessionsPage() {
  const { user } = await requirePermission('manage_sessions')
  const sessions = await listSessions()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Curriculum Sessions</h1>
        <p className="text-slate-500 mt-1">Schedule sessions, display check-in QR codes and track attendance.</p>
      </div>
      <SessionsTable sessions={sessions} currentUserId={user.id} />
    </div>
  )
}
