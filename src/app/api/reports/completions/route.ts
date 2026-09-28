import { NextResponse } from 'next/server'
import { AuthorizationError, actionError, requirePermission } from '@/lib/auth/authorization'
import { createAdminClient } from '@/lib/supabase/admin'
import { fetchAllRows } from '@/lib/supabase/paginate'
import { logEvent } from '@/lib/actions/activity.actions'
import { parseReportFilters } from '@/lib/reporting/filters'
import { buildCompletionRows, COMPLETION_EXPORT_COLUMNS } from '@/lib/reporting/export'
import { toCsv } from '@/lib/reporting/csv'
import { APP_TIME_ZONE } from '@/lib/datetime'
import type { ReportModule } from '@/lib/reporting/metrics'

// Completion export. Requires View Analytics AND Export Analytics (Super Admins
// hold both); data is generated server-side only after both checks pass.
export async function GET(request: Request) {
  try {
    await requirePermission('view_analytics')
    const { user } = await requirePermission('export_analytics')

    const url = new URL(request.url)
    const format = url.searchParams.get('format') === 'json' ? 'json' : 'csv'
    const status = url.searchParams.get('status') === 'all' ? 'all' : 'completed'
    // Date filters apply to completion time; with no period parameter the export covers all time.
    const params = Object.fromEntries(url.searchParams)
    const parsed = parseReportFilters(params, new Date(), APP_TIME_ZONE)
    const hasPeriod = ['from', 'to', 'year', 'month'].some(key => url.searchParams.has(key))
    const filters = {
      from: hasPeriod ? parsed.from : undefined,
      to: hasPeriod ? parsed.to : undefined,
      trackId: parsed.trackId, moduleId: parsed.moduleId,
    }

    const service = createAdminClient()
    // Paged reads: an export must never be silently truncated by the API row cap.
    const [moduleRows, progressRows, people, sessionRows] = await Promise.all([
      fetchAllRows((from, to) => service.from('modules').select('id, parent_id, title, module_code, module_order')
        .is('deleted_at', null).order('id').range(from, to)),
      fetchAllRows((from, to) => {
        const query = service.from('learner_progress')
          .select('learner_id, module_id, status, completed_at, completion_method, source_session_id')
        return (status === 'completed' ? query.eq('status', 'completed') : query).order('id').range(from, to)
      }),
      fetchAllRows((from, to) => service.from('users').select('id, full_name, email').is('deleted_at', null).order('id').range(from, to)),
      fetchAllRows((from, to) => service.from('curriculum_sessions').select('id, title, starts_at, session_teachers(admin_id)').order('id').range(from, to)),
    ])

    const sessions = new Map((sessionRows as unknown as { id: string; title: string; starts_at: string; session_teachers: { admin_id: string }[] }[])
      .map(row => [row.id, { title: row.title, starts_at: row.starts_at, teacher_ids: row.session_teachers.map(teacher => teacher.admin_id) }]))
    const rows = buildCompletionRows({
      progress: progressRows,
      modules: moduleRows as ReportModule[],
      learners: new Map(people.map(person => [person.id, { full_name: person.full_name, email: person.email }])),
      sessions,
      teacherNames: new Map(people.map(person => [person.id, person.full_name || person.email])),
      filters,
    })

    await logEvent(user.id, 'report_exported', 'reports', undefined, {
      report: 'completions', format, status, row_count: rows.length,
      filters: { from: filters.from ?? null, to: filters.to ?? null, track: filters.trackId ?? null, module: filters.moduleId ?? null },
    })

    const stamp = new Date().toISOString().slice(0, 10)
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="completions-${stamp}.${format}"`,
    }
    if (format === 'json') {
      return new NextResponse(JSON.stringify({ generated_at: new Date().toISOString(), filters, rows }, null, 2), {
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
    return new NextResponse(toCsv(COMPLETION_EXPORT_COLUMNS, rows), {
      headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8' },
    })
  } catch (error) {
    if (!(error instanceof AuthorizationError)) console.error('[reports.completions]', error)
    const status = error instanceof AuthorizationError ? (error.code === 'UNAUTHENTICATED' ? 401 : 403) : 500
    return NextResponse.json({ error: actionError(error, 'Export failed') }, { status })
  }
}
