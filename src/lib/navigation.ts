import type { AdminPermission } from '@/lib/auth/roles'
import type { UserRole } from '@/lib/types/app.types'

export type NavKey = 'dashboard' | 'curriculum' | 'sessions' | 'tracking' | 'analytics' | 'members'
  | 'permissions' | 'settings' | 'learning' | 'my-curriculum' | 'progress'
export type NavItem = { key: NavKey; name: string; href: string }

// Navigation is a convenience only; every page re-checks authorization server-side.
export function buildNavigation(role: UserRole, permissions: readonly AdminPermission[]): NavItem[] {
  if (role === 'super_admin') {
    return [
      { key: 'dashboard', name: 'Dashboard', href: '/admin' },
      { key: 'curriculum', name: 'Curriculum', href: '/admin/modules' },
      { key: 'sessions', name: 'Sessions', href: '/admin/sessions' },
      { key: 'tracking', name: 'Tracking', href: '/admin/tracking' },
      { key: 'analytics', name: 'Analytics', href: '/admin/analytics' },
      { key: 'members', name: 'Members', href: '/admin/users' },
      { key: 'permissions', name: 'Permissions', href: '/admin/permissions' },
      { key: 'settings', name: 'Settings', href: '/admin/settings' },
    ]
  }
  if (role === 'admin') {
    const granted = new Set(permissions)
    const administration: NavItem[] = [
      ...(granted.has('view_session_tracking') ? [{ key: 'tracking' as const, name: 'Tracking', href: '/admin/tracking' }] : []),
      ...(granted.has('view_analytics') ? [{ key: 'analytics' as const, name: 'Analytics', href: '/admin/analytics' }] : []),
      ...(granted.has('manage_curriculum') ? [{ key: 'curriculum' as const, name: 'Curriculum', href: '/admin/modules' }] : []),
      ...(granted.has('manage_users') ? [{ key: 'members' as const, name: 'Learners', href: '/admin/users' }] : []),
    ]
    return [
      { key: 'dashboard', name: 'Dashboard', href: '/admin' },
      // Every Admin sees Sessions: teaching-only Admins need their assigned sessions.
      { key: 'sessions', name: 'Sessions', href: '/admin/sessions' },
      ...administration,
      { key: 'learning', name: 'My Learning', href: '/learner' },
      { key: 'my-curriculum', name: 'My Curriculum', href: '/learner/modules' },
      { key: 'progress', name: 'My Progress', href: '/learner/progress' },
      { key: 'settings', name: 'Settings', href: '/learner/settings' },
    ]
  }
  return [
    { key: 'dashboard', name: 'Today', href: '/learner' },
    { key: 'my-curriculum', name: 'Curriculum', href: '/learner/modules' },
    { key: 'progress', name: 'Progress', href: '/learner/progress' },
    { key: 'settings', name: 'Settings', href: '/learner/settings' },
  ]
}
