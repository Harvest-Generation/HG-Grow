export type UserRole = 'super_admin' | 'admin' | 'user'

export type ModuleStatus = 'not_started' | 'in_progress' | 'completed'

export type ActivityEvent =
  | 'module_opened'
  | 'pdf_downloaded'
  | 'module_completed'
  | 'module_started'
  | 'user_login'
  | 'teacher_assigned'
  | 'teacher_unassigned'
  | 'module_created'
  | 'module_updated'
  | 'pdf_uploaded'
  | 'session_created'
  | 'session_updated'
  | 'session_cancelled'
  | 'session_completed'
  | 'session_qr_generated'
  | 'session_qr_revoked'
  | 'session_attendance_recorded'
  | 'report_exported'
  | 'account_provisioned'
  | 'permission_changed'
  | 'account_updated'

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface SessionUser {
  id: string
  email: string
  fullName: string | null
  role: UserRole
  avatarUrl: string | null
}
