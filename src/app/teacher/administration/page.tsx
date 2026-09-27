import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/authorization'
import type { AdminPermission } from '@/lib/auth/roles'

const destinations: { permission: AdminPermission; label: string; href: string }[] = [
  { permission: 'manage_sessions', label: 'Sessions', href: '/admin/sessions' },
  { permission: 'view_session_tracking', label: 'Session tracking', href: '/admin/tracking' },
  { permission: 'view_analytics', label: 'Analytics', href: '/admin/analytics' },
  { permission: 'manage_curriculum', label: 'Curriculum', href: '/admin/modules' },
  { permission: 'manage_users', label: 'Learner management', href: '/admin/users' },
]
export default async function AdministrationPage() {
  const { supabase } = await requireAdmin()
  const allowed = await Promise.all(destinations.map(async destination => {
    const { data, error } = await supabase.rpc('has_admin_permission', { requested_permission: destination.permission })
    return !error && data ? destination : null
  }))
  return <div className="space-y-6"><h1 className="text-3xl font-bold">Administration</h1>
    <p>Your assigned administrative permissions appear here.</p>
    {allowed.filter(destination => destination !== null).map(destination =>
      <Link className="block rounded-lg border p-4" key={destination.permission} href={destination.href}>{destination.label}</Link>)}
  </div>
}
