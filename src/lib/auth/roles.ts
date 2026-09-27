import type { UserRole } from '@/lib/types/app.types'

export const ADMIN_PERMISSIONS = ['manage_sessions', 'view_session_tracking', 'view_analytics',
  'export_analytics', 'manage_curriculum', 'manage_users'] as const
export type AdminPermission = typeof ADMIN_PERMISSIONS[number]
export const ROLE_LABELS: Record<UserRole, string> = { user: 'Learner', admin: 'Admin', super_admin: 'Super Admin' }
export function isSuperAdmin(role: string) { return role === 'super_admin' }
export function isAdmin(role: string) { return role === 'admin' || isSuperAdmin(role) }
export function roleHome(role: string) {
  return isSuperAdmin(role) ? '/admin' : isAdmin(role) ? '/teacher' : '/learner'
}
