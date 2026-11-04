'use server'

import { createHash } from 'node:crypto'
import { z } from 'zod'
import { sessionDateBounds } from '@/lib/datetime'
import { revalidatePath } from 'next/cache'
import { isSuperAdmin } from '@/lib/auth/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import { chunk, fetchAllRows } from '@/lib/supabase/paginate'
import {
  AuthorizationError,
  actionError,
  requireActiveUser,
  requirePermission,
  requireAdmin,
  requireSessionManager,
  requireSessionViewer,
} from '@/lib/auth/authorization'
import {
  checkInPath,
  isScanSuccess,
  isWellFormedQrToken,
  SCAN_FAILURE_RESULTS,
  type ScanFailureResult,
  type ScanSuccessResult,
} from '@/lib/sessions/qr'
import type { ActionResult } from '@/lib/types/app.types'

const uuidSchema = z.string().uuid()
const sessionInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  teacherIds: z.array(uuidSchema).min(1, 'Assign at least one teacher').max(20),
}).refine(value => value.endDate >= value.startDate, 'End date must be on or after the start date')
  .transform(value => ({ ...value, ...sessionDateBounds(value.startDate, value.endDate) }))

export type SessionInput = z.input<typeof sessionInputSchema>

// Database authorization/validation errors carry safe, user-facing messages.
const SAFE_DATABASE_ERRORS = new Set(['42501', '22023', '23514', 'P0002'])
class SessionActionError extends Error {}
function throwIfError(error: { code?: string; message: string } | null) {
  if (!error) return
  if (error.code && SAFE_DATABASE_ERRORS.has(error.code)) throw new SessionActionError(error.message)
  throw error
}
function failure(scope: string, error: unknown, fallback: string) {
  console.error(`[${scope}]`, error)
  if (error instanceof SessionActionError) return error.message
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? fallback
  return actionError(error, fallback)
}

function revalidateSessions(sessionId?: string) {
  revalidatePath('/admin/sessions')
  if (sessionId) revalidatePath(`/admin/sessions/${sessionId}`)
}

async function displayNames(ids: string[]) {
  // Called only after an authorization check; ids come from RLS-visible rows.
  const unique = Array.from(new Set(ids))
  if (unique.length === 0) return new Map<string, { full_name: string | null; email: string }>()
  const service = createAdminClient()
  const rows = (await Promise.all(chunk(unique).map(async part => {
    const { data, error } = await service.from('users').select('id, full_name, email').in('id', part)
    if (error) throw error
    return data || []
  }))).flat()
  return new Map(rows.map(row => [row.id, { full_name: row.full_name, email: row.email }]))
}

export type TeacherCandidate = { id: string; fullName: string | null; isSuperAdmin: boolean }

export async function getSessionTeacherCandidates(moduleId: string): Promise<ActionResult<TeacherCandidate[]>> {
  try {
    const parsedModuleId = uuidSchema.parse(moduleId)
    const { supabase } = await requirePermission('manage_sessions')
    const { data, error } = await supabase.rpc('list_session_teacher_candidates', { target_module_id: parsedModuleId })
    throwIfError(error)
    return {
      success: true,
      data: (data || []).map(row => ({
        id: row.candidate_id, fullName: row.candidate_name, isSuperAdmin: row.candidate_is_super_admin,
      })),
    }
  } catch (err) {
    return { success: false, error: failure('getSessionTeacherCandidates', err, 'Failed to load teachers.') }
  }
}

export type SessionModuleOption = { id: string; title: string; module_code: string | null; parent_id: string | null; module_order: number }

// Modules offered in the create form: those the actor may teach. The RPC
// re-checks on submit; this only avoids offering impossible choices.
export async function getSessionModuleOptions(): Promise<SessionModuleOption[]> {
  try {
    const { supabase, user } = await requirePermission('manage_sessions')
    const { data: modules, error } = await supabase.from('modules')
      .select('id, title, module_code, parent_id, module_order, archived_at').is('deleted_at', null).order('module_order')
    if (error) throw error
    let teachable = (_moduleId: string) => true
    if (!isSuperAdmin(user.role)) {
      const { data: grants, error: grantError } = await supabase.from('module_teaching_permissions')
        .select('module_id').eq('user_id', user.id)
      if (grantError) throw grantError
      const granted = new Set((grants || []).map(grant => grant.module_id))
      teachable = moduleId => granted.has(moduleId)
    }
    // Sessions are held for lessons; tracks are offered only to group them.
    const lessons = (modules || []).filter(module => module.parent_id && !module.archived_at && teachable(module.id))
    const tracks = new Set(lessons.map(lesson => lesson.parent_id))
    return (modules || []).filter(module => lessons.includes(module) || (!module.parent_id && tracks.has(module.id)))
  } catch (err) {
    console.error('[getSessionModuleOptions]', err)
    return []
  }
}

export async function createSession(moduleId: string, input: SessionInput): Promise<ActionResult<{ sessionId: string }>> {
  try {
    const parsedModuleId = uuidSchema.parse(moduleId)
    const value = sessionInputSchema.parse(input)
    const { supabase } = await requirePermission('manage_sessions')
    const { data, error } = await supabase.rpc('create_curriculum_session', {
      target_module_id: parsedModuleId, session_title: value.title,
      session_starts_at: value.startsAt, session_ends_at: value.endsAt, teacher_ids: value.teacherIds,
    })
    throwIfError(error)
    revalidateSessions()
    return { success: true, data: { sessionId: data as string } }
  } catch (err) {
    return { success: false, error: failure('createSession', err, 'Failed to create session.') }
  }
}

export async function updateSession(sessionId: string, input: SessionInput): Promise<ActionResult> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const value = sessionInputSchema.parse(input)
    const { supabase } = await requireSessionManager(parsedSessionId)
    const { error } = await supabase.rpc('update_curriculum_session', {
      target_session_id: parsedSessionId, session_title: value.title,
      session_starts_at: value.startsAt, session_ends_at: value.endsAt, teacher_ids: value.teacherIds,
    })
    throwIfError(error)
    revalidateSessions(parsedSessionId)
    return { success: true, data: undefined }
  } catch (err) {
    return { success: false, error: failure('updateSession', err, 'Failed to update session.') }
  }
}

export async function closeSession(sessionId: string, status: 'completed' | 'cancelled'): Promise<ActionResult> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const finalStatus = z.enum(['completed', 'cancelled']).parse(status)
    const { supabase } = await requireSessionManager(parsedSessionId)
    const { error } = await supabase.rpc('close_curriculum_session', {
      target_session_id: parsedSessionId, final_status: finalStatus,
    })
    throwIfError(error)
    revalidateSessions(parsedSessionId)
    return { success: true, data: undefined }
  } catch (err) {
    return { success: false, error: failure('closeSession', err, 'Failed to close session.') }
  }
}

export type IssuedQr = { checkInPath: string; tokenId: string; validFrom: string; expiresAt: string }

// The raw token exists only in this response; it is never persisted or logged.
export async function issueSessionQr(sessionId: string): Promise<ActionResult<IssuedQr>> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const { supabase } = await requireSessionManager(parsedSessionId)
    const { data, error } = await supabase.rpc('issue_session_qr_token', { target_session_id: parsedSessionId })
    throwIfError(error)
    const issued = data?.[0]
    if (!issued || !isWellFormedQrToken(issued.token)) throw new Error('QR token was not issued')
    revalidateSessions(parsedSessionId)
    return {
      success: true,
      data: {
        checkInPath: checkInPath(issued.token), tokenId: issued.token_id,
        validFrom: issued.token_valid_from, expiresAt: issued.token_expires_at,
      },
    }
  } catch (err) {
    return { success: false, error: failure('issueSessionQr', err, 'Failed to generate QR code.') }
  }
}

export async function revokeSessionQr(sessionId: string): Promise<ActionResult<{ revoked: number }>> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const { supabase } = await requireSessionManager(parsedSessionId)
    const { data, error } = await supabase.rpc('revoke_session_qr_tokens', { target_session_id: parsedSessionId })
    throwIfError(error)
    revalidateSessions(parsedSessionId)
    return { success: true, data: { revoked: data ?? 0 } }
  } catch (err) {
    return { success: false, error: failure('revokeSessionQr', err, 'Failed to revoke QR code.') }
  }
}

export async function addSessionAttendees(sessionId: string, learnerIds: string[]): Promise<ActionResult<{ added: number }>> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const parsedLearnerIds = Array.from(new Set(z.array(uuidSchema).min(1).max(500).parse(learnerIds)))
    const { supabase } = await requireSessionManager(parsedSessionId)
    const { data, error } = await supabase.rpc('add_session_attendees', {
      target_session_id: parsedSessionId, learner_ids: parsedLearnerIds,
    })
    throwIfError(error)
    revalidateSessions(parsedSessionId)
    return { success: true, data: { added: data ?? 0 } }
  } catch (err) {
    return { success: false, error: failure('addSessionAttendees', err, 'Failed to add attendees.') }
  }
}

export type SessionStatus = 'scheduled' | 'active' | 'completed' | 'cancelled'
export type SessionSummary = {
  id: string
  title: string
  moduleId: string
  moduleTitle: string
  moduleCode: string | null
  startsAt: string
  endsAt: string
  status: SessionStatus
  teachers: { id: string; fullName: string | null }[]
  attendeeCount: number
  completionCount: number
}

type SessionRow = {
  id: string; title: string; module_id: string; starts_at: string; ends_at: string; status: string; created_by: string
  modules: { title: string; module_code: string | null } | null
  session_teachers: { admin_id: string }[]
  session_attendances: { completion_granted_at: string | null }[]
}

function summarize(row: SessionRow, names: Map<string, { full_name: string | null }>): SessionSummary {
  return {
    id: row.id, title: row.title, moduleId: row.module_id,
    moduleTitle: row.modules?.title ?? 'Unknown module', moduleCode: row.modules?.module_code ?? null,
    startsAt: row.starts_at, endsAt: row.ends_at, status: row.status as SessionStatus,
    teachers: row.session_teachers.map(teacher => ({
      id: teacher.admin_id, fullName: names.get(teacher.admin_id)?.full_name ?? null,
    })),
    attendeeCount: row.session_attendances.length,
    completionCount: row.session_attendances.filter(attendance => attendance.completion_granted_at).length,
  }
}

const SESSION_SELECT = 'id, title, module_id, starts_at, ends_at, status, created_by, modules(title, module_code), session_teachers(admin_id), session_attendances(completion_granted_at)'

// Every Admin may list sessions relevant to them (teaching-only Admins need
// their assigned sessions). RLS decides visibility; management stays gated.
export async function listSessions(): Promise<SessionSummary[]> {
  try {
    const { supabase, user } = await requireAdmin()
    const data = await fetchAllRows((from, to) => supabase.from('curriculum_sessions').select(SESSION_SELECT)
      .is('deleted_at', null).order('starts_at', { ascending: false }).order('id').range(from, to))
    const rows = data as unknown as SessionRow[]
    // RLS also exposes sessions a staff member attended as a learner; the
    // management list shows only sessions they host (all, for Super Admins).
    const hosted = isSuperAdmin(user.role) ? rows : rows.filter(row => row.created_by === user.id
      || row.session_teachers.some(teacher => teacher.admin_id === user.id))
    const names = await displayNames(hosted.flatMap(row => row.session_teachers.map(teacher => teacher.admin_id)))
    return hosted.map(row => summarize(row, names))
  } catch (err) {
    console.error('[listSessions]', err)
    return []
  }
}

export type SessionAttendee = {
  learnerId: string
  fullName: string | null
  email: string
  /** First QR check-in time; null if only recorded manually. */
  scannedAt: string | null
  manualRecordedAt: string | null
  method: string
  completionGrantedAt: string | null
  moduleStatus: string
}
export type SessionQrState = { tokenId: string; validFrom: string; expiresAt: string; revokedAt: string | null } | null
export type SessionDetails = SessionSummary & {
  createdBy: string
  attendees: SessionAttendee[]
  qr: SessionQrState
  /** Viewer may edit/QR/close/add attendance (is_session_manager). */
  canManage: boolean
  /** Viewer may record manual completion overrides for attendees. */
  canOverride: boolean
}

export async function getSessionDetails(sessionId: string): Promise<SessionDetails | null> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const { supabase, canManage, isTeacher } = await requireSessionViewer(parsedSessionId)
    const [sessionResult, attendanceResult, qrResult] = await Promise.all([
      supabase.from('curriculum_sessions').select(SESSION_SELECT).eq('id', parsedSessionId).maybeSingle(),
      supabase.from('session_attendances')
        .select('learner_id, scanned_at, manual_recorded_at, attendance_method, completion_granted_at')
        .eq('session_id', parsedSessionId).order('created_at', { ascending: false }),
      supabase.from('session_qr_tokens').select('id, valid_from, expires_at, revoked_at')
        .eq('session_id', parsedSessionId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (sessionResult.error) throw sessionResult.error
    if (attendanceResult.error) throw attendanceResult.error
    if (qrResult.error) throw qrResult.error
    if (!sessionResult.data) return null
    const row = sessionResult.data as unknown as SessionRow
    const attendances = attendanceResult.data || []
    const learnerIds = attendances.map(attendance => attendance.learner_id)

    const { data: progress, error: progressError } = learnerIds.length
      ? await supabase.from('learner_progress').select('learner_id, status')
        .eq('module_id', row.module_id).in('learner_id', learnerIds)
      : { data: [], error: null }
    if (progressError) throw progressError
    const statusByLearner = new Map((progress || []).map(entry => [entry.learner_id, entry.status]))
    const names = await displayNames([...learnerIds, ...row.session_teachers.map(teacher => teacher.admin_id)])

    return {
      ...summarize(row, names),
      createdBy: row.created_by,
      attendees: attendances.map(attendance => ({
        learnerId: attendance.learner_id,
        fullName: names.get(attendance.learner_id)?.full_name ?? null,
        email: names.get(attendance.learner_id)?.email ?? '',
        scannedAt: attendance.scanned_at,
        manualRecordedAt: attendance.manual_recorded_at,
        method: attendance.attendance_method,
        completionGrantedAt: attendance.completion_granted_at,
        // Progress is visible to session staff; tracking-only viewers fall back to attendance.
        moduleStatus: statusByLearner.get(attendance.learner_id)
          ?? (attendance.completion_granted_at ? 'completed' : canManage || isTeacher ? 'not_started' : 'unknown'),
      })),
      qr: qrResult.data ? {
        tokenId: qrResult.data.id, validFrom: qrResult.data.valid_from,
        expiresAt: qrResult.data.expires_at, revokedAt: qrResult.data.revoked_at,
      } : null,
      canManage,
      canOverride: canManage || isTeacher,
    }
  } catch (err) {
    if (!(err instanceof AuthorizationError)) console.error('[getSessionDetails]', err)
    return null
  }
}

export type SessionLiveStats = { status: SessionStatus; attendeeCount: number; completionCount: number; qr: SessionQrState }

export async function getSessionLiveStats(sessionId: string): Promise<ActionResult<SessionLiveStats>> {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const { supabase } = await requireSessionManager(parsedSessionId)
    const [sessionResult, attendanceResult, qrResult] = await Promise.all([
      supabase.from('curriculum_sessions').select('status').eq('id', parsedSessionId).single(),
      supabase.from('session_attendances').select('completion_granted_at').eq('session_id', parsedSessionId),
      supabase.from('session_qr_tokens').select('id, valid_from, expires_at, revoked_at')
        .eq('session_id', parsedSessionId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    const error = sessionResult.error || attendanceResult.error || qrResult.error
    if (error) throw error
    const attendances = attendanceResult.data || []
    return {
      success: true,
      data: {
        status: sessionResult.data.status as SessionStatus,
        attendeeCount: attendances.length,
        completionCount: attendances.filter(attendance => attendance.completion_granted_at).length,
        qr: qrResult.data ? {
          tokenId: qrResult.data.id, validFrom: qrResult.data.valid_from,
          expiresAt: qrResult.data.expires_at, revokedAt: qrResult.data.revoked_at,
        } : null,
      },
    }
  } catch (err) {
    return { success: false, error: failure('getSessionLiveStats', err, 'Failed to load session status.') }
  }
}

// Active learners not yet attending. Authorized by session management in the
// database (no legacy teacher assignment needed); re-validated on submit.
export async function getAttendanceCandidates(sessionId: string) {
  try {
    const parsedSessionId = uuidSchema.parse(sessionId)
    const { supabase } = await requireSessionManager(parsedSessionId)
    // The RPC's result set is also subject to the API row cap, so page it.
    const data = await fetchAllRows(async (from, to) => {
      const result = await supabase.rpc('list_session_attendance_candidates', { target_session_id: parsedSessionId }).range(from, to)
      throwIfError(result.error)
      return result
    })
    return data.map(row => ({ id: row.candidate_id, full_name: row.candidate_name, email: row.candidate_email }))
  } catch (err) {
    console.error('[getAttendanceCandidates]', err)
    return []
  }
}

export type ScanSuccess = {
  result: ScanSuccessResult
  session: { id: string; title: string; startsAt: string; endsAt: string }
  module: { id: string; title: string; moduleCode: string | null }
  teachers: string[]
  scannedAt: string
  completedAt: string | null
  notesUnlocked: boolean
}
export type ScanOutcome = { ok: true; data: ScanSuccess } | { ok: false; result: ScanFailureResult }

type ScanRpcPayload = {
  result: string
  session?: { id: string; title: string; starts_at: string; ends_at: string }
  module?: { id: string; title: string; module_code: string | null }
  teachers?: string[]
  attendance?: { scanned_at: string }
  progress?: { completed_at: string | null }
  notes_unlocked?: boolean
}

// Learner identity, module, teachers and completion are all resolved by the
// database from auth.uid() and the token; the client supplies only the token.
export async function scanSessionQr(token: string): Promise<ScanOutcome> {
  let supabase
  let user
  try {
    ({ supabase, user } = await requireActiveUser())
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return { ok: false, result: err.code === 'INACTIVE_ACCOUNT' ? 'inactive_account' : 'unauthenticated' }
    }
    console.error('[scanSessionQr]', err)
    return { ok: false, result: 'error' }
  }
  if (!isWellFormedQrToken(token)) return { ok: false, result: 'invalid_token' }

  const { data, error } = await supabase.rpc('scan_session_qr', { qr_token: token })
  if (error || !data) {
    console.error('[scanSessionQr]', error)
    return { ok: false, result: 'error' }
  }
  const payload = data as unknown as ScanRpcPayload
  if (!isScanSuccess(payload.result)) {
    // Rejected scans write nothing to the database; log enough to diagnose
    // without the credential (a short hash fingerprint, never the raw token).
    console.warn(JSON.stringify({
      event: 'qr_scan_rejected', result: payload.result, user_id: user.id,
      token_fingerprint: createHash('sha256').update(token).digest('hex').slice(0, 12),
    }))
    const known = (SCAN_FAILURE_RESULTS as readonly string[]).includes(payload.result)
    return { ok: false, result: known ? payload.result as ScanFailureResult : 'error' }
  }
  if (!payload.session || !payload.module || !payload.attendance) return { ok: false, result: 'error' }

  revalidatePath('/learner')
  revalidatePath('/learner/modules')
  revalidatePath('/learner/progress')
  revalidatePath(`/learner/modules/${payload.module.id}`)
  return {
    ok: true,
    data: {
      result: payload.result,
      session: {
        id: payload.session.id, title: payload.session.title,
        startsAt: payload.session.starts_at, endsAt: payload.session.ends_at,
      },
      module: { id: payload.module.id, title: payload.module.title, moduleCode: payload.module.module_code },
      teachers: payload.teachers ?? [],
      scannedAt: payload.attendance.scanned_at,
      completedAt: payload.progress?.completed_at ?? null,
      notesUnlocked: Boolean(payload.notes_unlocked),
    },
  }
}
