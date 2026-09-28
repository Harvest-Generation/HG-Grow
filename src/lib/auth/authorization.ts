import { ADMIN_PERMISSIONS, isAdmin, isSuperAdmin, type AdminPermission } from './roles'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Database } from '@/lib/types/database.types'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserRole } from '@/lib/types/app.types'

type ServerClient = Awaited<ReturnType<typeof createServerClient>>
type AdminClient = ReturnType<typeof createAdminClient>

export type ActiveUser = {
  id: string
  email: string
  role: UserRole
  fullName: string | null
}

export class AuthorizationError extends Error {
  constructor(
    public code: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'INACTIVE_ACCOUNT' | 'NOT_FOUND',
    message: string
  ) {
    super(message)
    this.name = 'AuthorizationError'
  }
}

function isUserRole(role: string): role is UserRole {
  return role === 'super_admin' || role === 'admin' || role === 'user'
}

export async function requireActiveUser(): Promise<{
  supabase: ServerClient
  user: ActiveUser
}> {
  const supabase = await createServerClient()
  const { data: authData, error: authError } = await supabase.auth.getUser()

  if (authError || !authData.user) {
    throw new AuthorizationError('UNAUTHENTICATED', 'Unauthenticated')
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('id, email, full_name, role, is_active, deleted_at')
    .eq('id', authData.user.id)
    .maybeSingle()

  if (profileError || !profile) {
    throw new AuthorizationError('UNAUTHENTICATED', 'User profile not found')
  }

  if (!profile.is_active || profile.deleted_at) {
    throw new AuthorizationError('INACTIVE_ACCOUNT', 'Account is inactive')
  }

  if (!isUserRole(profile.role)) {
    throw new AuthorizationError('FORBIDDEN', 'Invalid user role')
  }

  return {
    supabase,
    user: {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      fullName: profile.full_name,
    },
  }
}

export async function requireSuperAdmin(): Promise<{
  supabase: ServerClient
  admin: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  if (!isSuperAdmin(user.role)) {
    throw new AuthorizationError('FORBIDDEN', 'Super Admin access required')
  }
  return { supabase, admin: user }
}

export async function requireAdmin() {
  const { supabase, user } = await requireActiveUser()
  if (!isAdmin(user.role)) throw new AuthorizationError('FORBIDDEN', 'Admin access required')
  return { supabase, user, admin: user }
}

export async function requirePermission(permission: AdminPermission) {
  const context = await requireAdmin()
  const { data, error } = await context.supabase.rpc('has_admin_permission', { requested_permission: permission })
  if (error || !data) throw new AuthorizationError('FORBIDDEN', 'Permission required: ' + permission)
  return context
}

export async function requireModuleTeachingPermission(moduleId: string) {
  const context = await requireAdmin()
  const { data, error } = await context.supabase.rpc('can_teach_module', { target_module_id: moduleId })
  if (error || !data) throw new AuthorizationError('FORBIDDEN', 'Module teaching permission required')
  return context
}

/**
 * Permissions the caller holds, for navigation/UI only. Super Admins hold all;
 * Admins read their own grants through RLS. Server actions still re-check.
 */
export async function getGrantedPermissions(supabase: ServerClient, user: ActiveUser): Promise<AdminPermission[]> {
  if (isSuperAdmin(user.role)) return [...ADMIN_PERMISSIONS]
  if (!isAdmin(user.role)) return []
  const { data, error } = await supabase.from('admin_permissions').select('permission').eq('user_id', user.id)
  if (error) throw error
  const known = new Set<string>(ADMIN_PERMISSIONS)
  return (data || []).map(row => row.permission).filter((permission): permission is AdminPermission => known.has(permission))
}

export async function requireTeacherOrAdmin(): Promise<{
  supabase: ServerClient
  user: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  if (!isAdmin(user.role)) {
    throw new AuthorizationError('FORBIDDEN', 'Teacher or admin access required')
  }
  return { supabase, user }
}

export async function getAuthorizedAdminClientForAdmin(): Promise<{
  adminClient: AdminClient
  admin: ActiveUser
}> {
  const { admin } = await requireSuperAdmin()
  return { adminClient: createAdminClient(), admin }
}

export async function getAuthorizedAdminClientForActiveUser(): Promise<{
  adminClient: AdminClient
  user: ActiveUser
}> {
  const { user } = await requireActiveUser()
  return { adminClient: createAdminClient(), user }
}

export async function requireSelfOrAdmin(targetUserId: string): Promise<{
  supabase: ServerClient
  user: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  if (user.id !== targetUserId && !isSuperAdmin(user.role)) {
    throw new AuthorizationError('FORBIDDEN', 'Self or admin access required')
  }
  return { supabase, user }
}

async function teacherManagesLearner(
  adminClient: SupabaseClient<Database>,
  teacherId: string,
  learnerId: string,
  moduleId?: string
) {
  const { data: globalAssignment, error: assignmentError } = await adminClient
    .from('teacher_assignments')
    .select('id')
    .eq('teacher_id', teacherId)
    .eq('learner_id', learnerId)
    .eq('is_active', true)
    .maybeSingle()

  if (assignmentError) throw assignmentError
  if (globalAssignment) return true

  if (!moduleId) return false

  const { data: moduleAssignment, error: progressError } = await adminClient
    .from('learner_progress')
    .select('id')
    .eq('teacher_id', teacherId)
    .eq('learner_id', learnerId)
    .eq('module_id', moduleId)
    .maybeSingle()

  if (progressError) throw progressError
  return Boolean(moduleAssignment)
}

// Session-scoped relationship (Phase 2): the caller created/taught a session the
// learner attended and holds the module grant. Decided by the database as the caller.
async function teachesLearnerInSession(supabase: ServerClient, learnerId: string, moduleId?: string) {
  const { data, error } = moduleId
    ? await supabase.rpc('is_session_teacher_for_learner', { target_learner_id: learnerId, target_module_id: moduleId })
    : await supabase.rpc('is_session_teacher_of_learner', { target_learner_id: learnerId })
  if (error) throw error
  return Boolean(data)
}

export async function requireSelfOrAssignedTeacherOrAdmin(
  learnerId: string,
  moduleId?: string
): Promise<{
  adminClient: AdminClient
  user: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  const adminClient = createAdminClient()

  if (user.id === learnerId || isSuperAdmin(user.role)) {
    return { adminClient, user }
  }

  if (!isAdmin(user.role)) {
    throw new AuthorizationError('FORBIDDEN', 'Learner access denied')
  }

  if (moduleId) await requireModuleTeachingPermission(moduleId)
  const allowed = await teacherManagesLearner(adminClient, user.id, learnerId, moduleId)
    || await teachesLearnerInSession(supabase, learnerId, moduleId)
  if (!allowed) {
    throw new AuthorizationError('FORBIDDEN', 'Learner access denied')
  }

  return { adminClient, user }
}

export async function requireAssignedTeacherOrAdmin(
  learnerId: string,
  moduleId?: string
): Promise<{
  adminClient: AdminClient
  user: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  const adminClient = createAdminClient()

  if (isSuperAdmin(user.role)) {
    return { adminClient, user }
  }

  if (!isAdmin(user.role)) {
    throw new AuthorizationError('FORBIDDEN', 'Teacher or admin access required')
  }

  if (moduleId) await requireModuleTeachingPermission(moduleId)
  const allowed = await teacherManagesLearner(adminClient, user.id, learnerId, moduleId)
    || await teachesLearnerInSession(supabase, learnerId, moduleId)
  if (!allowed) {
    throw new AuthorizationError('FORBIDDEN', 'Learner access denied')
  }

  return { adminClient, user }
}

// Session management is decided by the database (is_session_manager): Super
// Admin, or manage_sessions + module teaching grant + created/teaches session.
export async function requireSessionManager(sessionId: string) {
  const context = await requireAdmin()
  const { data, error } = await context.supabase.rpc('is_session_manager', { target_session_id: sessionId })
  if (error || !data) throw new AuthorizationError('FORBIDDEN', 'Session access denied')
  return context
}

// Read access to a session's staff view: its managers, its teachers, or Admins
// with view_session_tracking. canManage gates every mutating control; the RPCs
// re-check it on each write.
export async function requireSessionViewer(sessionId: string) {
  const context = await requireAdmin()
  const [manager, teacher, tracking] = await Promise.all([
    context.supabase.rpc('is_session_manager', { target_session_id: sessionId }),
    context.supabase.rpc('is_session_teacher', { target_session_id: sessionId }),
    context.supabase.rpc('has_admin_permission', { requested_permission: 'view_session_tracking' }),
  ])
  const error = manager.error || teacher.error || tracking.error
  if (error) throw error
  if (!manager.data && !teacher.data && !tracking.data) {
    throw new AuthorizationError('FORBIDDEN', 'Session access denied')
  }
  return { ...context, canManage: Boolean(manager.data), isTeacher: Boolean(teacher.data) }
}

export function actionError(error: unknown, fallback = 'Operation failed. Please try again.') {
  if (error instanceof AuthorizationError) {
    return error.message
  }
  return fallback
}
