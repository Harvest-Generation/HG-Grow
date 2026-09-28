import { requireAdmin } from '@/lib/auth/authorization'
import { listSessions } from '@/lib/actions/sessions.actions'
import { SessionsTable } from '@/components/sessions/SessionsTable'

export const dynamic = 'force-dynamic'

// All Admins: sessions they host or teach (Super Admins: all). Creating needs
// manage_sessions, decided by the database.
export default async function AdminSessionsPage() {
  const { supabase, user } = await requireAdmin()
  const [sessions, { data: canCreate }] = await Promise.all([
    listSessions(),
    supabase.rpc('has_admin_permission', { requested_permission: 'manage_sessions' }),
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Curriculum Sessions</h1>
        <p className="text-slate-500 mt-1">
          {canCreate
            ? 'Schedule sessions, display check-in QR codes and track attendance.'
            : 'Sessions you have been assigned to teach.'}
        </p>
      </div>
      <SessionsTable sessions={sessions} currentUserId={user.id} canCreate={Boolean(canCreate)} />
    </div>
  )
}
