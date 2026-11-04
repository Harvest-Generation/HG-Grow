import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { chunk, fetchAllRows } from '@/lib/supabase/paginate'
import type { createServerClient } from '@/lib/supabase/server'
import type { ReportAttendance, ReportCompletion, ReportModule, ReportSession } from './metrics'

type ServerClient = Awaited<ReturnType<typeof createServerClient>>

/**
 * 'organization': Super Admins, and Admins holding the relevant permission
 *   (view_session_tracking / view_analytics / export_analytics), checked by the caller.
 * 'own': sessions the Admin created or teaches, read through RLS with their own client.
 * Attendance and completions of deleted accounts are excluded in both scopes.
 */
export type ReportScope = { kind: 'organization' } | { kind: 'own'; supabase: ServerClient; userId: string }

export type ReportData = {
  modules: ReportModule[]
  sessions: ReportSession[]
  attendances: ReportAttendance[]
  completions: ReportCompletion[]
  names: Map<string, string>
}

type SessionRow = {
  id: string; module_id: string; title: string; starts_at: string; ends_at: string; status: string
  created_by: string; session_teachers: { admin_id: string }[]
}

const SESSION_COLUMNS = 'id, module_id, title, starts_at, ends_at, status, created_by, session_teachers(admin_id)'

function toSession(row: SessionRow): ReportSession {
  return {
    id: row.id, module_id: row.module_id, title: row.title, starts_at: row.starts_at, ends_at: row.ends_at,
    status: row.status, teacher_ids: row.session_teachers.map(teacher => teacher.admin_id),
  }
}

export async function loadReportData(scope: ReportScope): Promise<ReportData> {
  // Called only after authorization. Names/modules come from the service client;
  // own-scope sessions and attendance are read with the caller's client (RLS).
  const service = createAdminClient()
  const modules = await fetchAllRows((from, to) => service.from('modules')
    .select('id, parent_id, title, module_code, module_order, module_group, is_published').is('deleted_at', null).order('id').range(from, to))

  let sessions: ReportSession[]
  let attendances: ReportAttendance[]
  let completions: ReportCompletion[]

  if (scope.kind === 'organization') {
    const [sessionRows, attendanceRows, progressRows] = await Promise.all([
      fetchAllRows((from, to) => service.from('curriculum_sessions').select(SESSION_COLUMNS).is('deleted_at', null).order('id').range(from, to)),
      fetchAllRows((from, to) => service.from('session_attendances').select('session_id, learner_id, completion_granted_at').order('id').range(from, to)),
      fetchAllRows((from, to) => service.from('learner_progress').select('learner_id, module_id, completed_at').eq('status', 'completed').order('id').range(from, to)),
    ])
    sessions = (sessionRows as unknown as SessionRow[]).map(toSession)
    attendances = attendanceRows
    completions = progressRows
  } else {
    const data = await fetchAllRows((from, to) => scope.supabase.from('curriculum_sessions').select(SESSION_COLUMNS)
      .is('deleted_at', null).order('id').range(from, to))
    // RLS may also expose sessions this Admin attended as a learner; keep only hosted/taught ones.
    sessions = (data as unknown as SessionRow[])
      .filter(row => row.created_by === scope.userId || row.session_teachers.some(teacher => teacher.admin_id === scope.userId))
      .map(toSession)
    const ids = sessions.map(session => session.id)
    attendances = (await Promise.all(chunk(ids).map(part => fetchAllRows((from, to) => scope.supabase.from('session_attendances')
      .select('session_id, learner_id, completion_granted_at').in('session_id', part).order('id').range(from, to))))).flat()
    // Own scope: only completions granted by the Admin's own sessions.
    const moduleOf = new Map(sessions.map(session => [session.id, session.module_id]))
    completions = attendances.filter(row => row.completion_granted_at).map(row => ({
      learner_id: row.learner_id, module_id: moduleOf.get(row.session_id)!, completed_at: row.completion_granted_at,
    }))
  }

  // Reports exclude deleted accounts (deactivated accounts' history still counts),
  // matching the export, which only lists non-deleted people.
  const deleted = new Set((await fetchAllRows((from, to) => service.from('users').select('id')
    .not('deleted_at', 'is', null).order('id').range(from, to))).map(row => row.id))
  if (deleted.size) {
    attendances = attendances.filter(row => !deleted.has(row.learner_id))
    completions = completions.filter(row => !deleted.has(row.learner_id))
  }

  const teacherIds = Array.from(new Set(sessions.flatMap(session => session.teacher_ids)))
  const names = new Map<string, string>()
  for (const part of chunk(teacherIds)) {
    const { data, error } = await service.from('users').select('id, full_name, email').in('id', part)
    if (error) throw error
    for (const row of data || []) names.set(row.id, row.full_name || row.email)
  }
  return { modules: (modules || []) as ReportModule[], sessions, attendances, completions, names }
}
