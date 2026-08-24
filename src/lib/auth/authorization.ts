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
  return role === 'admin' || role === 'teacher' || role === 'learner'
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

export async function requireAdmin(): Promise<{
  supabase: ServerClient
  admin: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  if (user.role !== 'admin') {
    throw new AuthorizationError('FORBIDDEN', 'Admin access required')
  }
  return { supabase, admin: user }
}

export async function requireTeacherOrAdmin(): Promise<{
  supabase: ServerClient
  user: ActiveUser
}> {
  const { supabase, user } = await requireActiveUser()
  if (user.role !== 'teacher' && user.role !== 'admin') {
    throw new AuthorizationError('FORBIDDEN', 'Teacher or admin access required')
  }
  return { supabase, user }
}

export async function getAuthorizedAdminClientForAdmin(): Promise<{
  adminClient: AdminClient
  admin: ActiveUser
}> {
  const { admin } = await requireAdmin()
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
  if (user.id !== targetUserId && user.role !== 'admin') {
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

export async function requireSelfOrAssignedTeacherOrAdmin(
  learnerId: string,
  moduleId?: string
): Promise<{
  adminClient: AdminClient
  user: ActiveUser
}> {
  const { user } = await requireActiveUser()
  const adminClient = createAdminClient()

  if (user.id === learnerId || user.role === 'admin') {
    return { adminClient, user }
  }

  if (user.role !== 'teacher') {
    throw new AuthorizationError('FORBIDDEN', 'Learner access denied')
  }

  const allowed = await teacherManagesLearner(adminClient, user.id, learnerId, moduleId)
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
  const { user } = await requireActiveUser()
  const adminClient = createAdminClient()

  if (user.role === 'admin') {
    return { adminClient, user }
  }

  if (user.role !== 'teacher') {
    throw new AuthorizationError('FORBIDDEN', 'Teacher or admin access required')
  }

  const allowed = await teacherManagesLearner(adminClient, user.id, learnerId, moduleId)
  if (!allowed) {
    throw new AuthorizationError('FORBIDDEN', 'Learner access denied')
  }

  return { adminClient, user }
}

export async function requireEventManager(eventId: string): Promise<{
  adminClient: AdminClient
  user: ActiveUser
}> {
  const { user } = await requireTeacherOrAdmin()
  const adminClient = createAdminClient()

  if (user.role === 'admin') {
    return { adminClient, user }
  }

  const { data: event, error } = await adminClient
    .from('events')
    .select('created_by, teacher_id, deleted_at')
    .eq('id', eventId)
    .maybeSingle()

  if (error) throw error
  if (!event || event.deleted_at) {
    throw new AuthorizationError('NOT_FOUND', 'Event not found')
  }

  if (event.created_by !== user.id && event.teacher_id !== user.id) {
    throw new AuthorizationError('FORBIDDEN', 'Event access denied')
  }

  return { adminClient, user }
}

export function actionError(error: unknown, fallback = 'Operation failed. Please try again.') {
  if (error instanceof AuthorizationError) {
    return error.message
  }
  return fallback
}
