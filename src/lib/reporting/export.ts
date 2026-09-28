import { inRange, moduleIndex, type ReportModule } from './metrics'

export const COMPLETION_EXPORT_COLUMNS = [
  'learner_name', 'learner_email', 'track', 'module_code', 'module_title', 'session_title', 'session_date',
  'teachers', 'completion_status', 'completed_at', 'completion_method',
] as const
export type CompletionExportRow = Record<typeof COMPLETION_EXPORT_COLUMNS[number], string | null>

export type ExportProgress = {
  learner_id: string; module_id: string; status: string; completed_at: string | null
  completion_method: string | null; source_session_id: string | null
}
export type ExportFilters = { from?: string; to?: string; trackId?: string; moduleId?: string }

/**
 * One row per learner + Module progress record (Modules only, never Tracks).
 * Provenance comes from learner_progress.source_session_id -> session -> session teachers.
 * Only name and email are exported about learners.
 */
export function buildCompletionRows(input: {
  progress: ExportProgress[]
  modules: ReportModule[]
  learners: Map<string, { full_name: string | null; email: string }>
  sessions: Map<string, { title: string; starts_at: string; teacher_ids: string[] }>
  teacherNames: Map<string, string>
  filters: ExportFilters
}): CompletionExportRow[] {
  const { byId, trackOf, leafIds } = moduleIndex(input.modules)
  const { from, to, trackId, moduleId } = input.filters
  return input.progress
    .filter(row => leafIds.has(row.module_id) && input.learners.has(row.learner_id))
    .filter(row => (!moduleId || row.module_id === moduleId) && (!trackId || byId.get(row.module_id)?.parent_id === trackId))
    .filter(row => (!from && !to) || inRange(row.completed_at, from, to))
    .map(row => {
      const module = byId.get(row.module_id)!
      const learner = input.learners.get(row.learner_id)!
      const session = row.source_session_id ? input.sessions.get(row.source_session_id) : undefined
      return {
        learner_name: learner.full_name, learner_email: learner.email,
        track: trackOf(row.module_id)?.title ?? null, module_code: module.module_code ?? null, module_title: module.title,
        session_title: session?.title ?? null, session_date: session?.starts_at ?? null,
        teachers: session ? session.teacher_ids.map(id => input.teacherNames.get(id) ?? 'Admin').join('; ') : null,
        completion_status: row.status, completed_at: row.completed_at, completion_method: row.completion_method,
      }
    })
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '') || (a.learner_email ?? '').localeCompare(b.learner_email ?? ''))
}
