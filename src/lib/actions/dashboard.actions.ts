'use server'

import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Json } from '@/lib/types/database.types'
import type { ActionResult, ActivityEvent } from '@/lib/types/app.types'

export interface ModuleDropOff {
  id: string
  title: string
  totalLearners: number
  completedCount: number
  dropOffRate: number
}

export interface RecentActivity {
  id: string
  userFullName: string | null
  event: string
  entityType: string | null
  createdAt: string
}

export interface ModuleAnalytics {
  title: string
  completionRate: number
  averageCompletionTime: number
}

export interface TeacherSummary {
  teacherName: string
  learnerCount: number
  avgProgress: number
}

export interface DashboardStats {
  totalLearners: number
  activeLearners: number
  inactiveLearners: number
  completionRate: number
  moduleDropOff: ModuleDropOff[]
  recentActivity: RecentActivity[]
  moduleAnalytics: ModuleAnalytics[]
  teacherSummaries: TeacherSummary[]
  learnerStatuses: { completed: number, inProgress: number, notStarted: number }
}

const ENGAGEMENT_EVENTS = new Set<ActivityEvent>([
  'user_login',
  'module_opened',
  'module_started',
  'module_completed',
  'pdf_downloaded',
])

function percentage(numerator: number, denominator: number) {
  return denominator > 0 ? Math.round((numerator / denominator) * 100) : 0
}

function isLearnerOriginated(event: ActivityEvent, metadata: Json | null) {
  if (!ENGAGEMENT_EVENTS.has(event)) return false
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') return true
  return (
    !('distributed_by' in metadata) &&
    metadata.action !== 'admin_created' &&
    metadata.learner_initiated !== false
  )
}

export async function getDashboardStats(): Promise<ActionResult<DashboardStats>> {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Unauthenticated' }

    const { data: caller, error: callerError } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()
    if (callerError || caller?.role !== 'admin') {
      return { success: false, error: 'Unauthorized' }
    }

    const admin = createAdminClient()
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const [
      learnersResult,
      modulesResult,
      progressResult,
      activityResult,
      assignmentsResult,
      teachersResult,
      recentActivityResult,
    ] = await Promise.all([
      admin
        .from('users')
        .select('id')
        .eq('is_active', true)
        .is('deleted_at', null),
      admin
        .from('modules')
        .select('id, title, module_order')
        .eq('is_published', true)
        .not('parent_id', 'is', null)
        .is('deleted_at', null)
        .order('module_order', { ascending: true }),
      admin
        .from('learner_progress')
        .select('module_id, learner_id, status, started_at, completed_at'),
      admin
        .from('activity_logs')
        .select('user_id, event, metadata')
        .gte('created_at', sevenDaysAgo),
      admin
        .from('teacher_assignments')
        .select('teacher_id, learner_id')
        .eq('is_active', true),
      admin
        .from('users')
        .select('id, full_name')
        .eq('role', 'teacher')
        .eq('is_active', true)
        .is('deleted_at', null),
      admin
        .from('activity_logs')
        .select('id, event, entity_type, created_at, users(full_name)')
        .order('created_at', { ascending: false })
        .limit(10),
    ])

    const queryError = [
      learnersResult.error,
      modulesResult.error,
      progressResult.error,
      activityResult.error,
      assignmentsResult.error,
      teachersResult.error,
      recentActivityResult.error,
    ].find(Boolean)
    if (queryError) throw queryError

    const learners = learnersResult.data ?? []
    const modules = modulesResult.data ?? []
    const learnerIds = new Set(learners.map(learner => learner.id))
    const moduleIds = new Set(modules.map(module => module.id))
    const total = learners.length

    const progress = (progressResult.data ?? []).filter(
      row => learnerIds.has(row.learner_id) && moduleIds.has(row.module_id)
    )
    const engagedLearners = new Set(
      progress
        .filter(row => row.status === 'in_progress' || row.status === 'completed')
        .map(row => row.learner_id)
    )
    const activeLearners = new Set(
      (activityResult.data ?? [])
        .filter(
          row => learnerIds.has(row.user_id) && isLearnerOriginated(row.event, row.metadata)
        )
        .map(row => row.user_id)
    ).size

    const moduleAnalytics: ModuleAnalytics[] = []
    const moduleDropOff: ModuleDropOff[] = []

    for (const module of modules) {
      const rows = progress.filter(row => row.module_id === module.id)
      const started = rows.filter(
        row => row.status === 'in_progress' || row.status === 'completed'
      )
      const completed = rows.filter(row => row.status === 'completed')
      const validDurations = completed.flatMap(row => {
        if (!row.started_at || !row.completed_at) return []
        const duration = new Date(row.completed_at).getTime() - new Date(row.started_at).getTime()
        return duration >= 0 ? [duration / (1000 * 60 * 60)] : [] // Calculate in hours
      })
      const avgHours = validDurations.length > 0
        ? Math.round(validDurations.reduce((sum, hours) => sum + hours, 0) / validDurations.length)
        : 0

      moduleAnalytics.push({
        title: module.title,
        completionRate: percentage(completed.length, rows.length),
        averageCompletionTime: avgHours,
      })

      if (started.length > 0) {
        moduleDropOff.push({
          id: module.id,
          title: module.title,
          totalLearners: started.length,
          completedCount: completed.length,
          dropOffRate: percentage(started.length - completed.length, started.length),
        })
      }
    }

    const assignments = (assignmentsResult.data ?? []).filter(assignment =>
      learnerIds.has(assignment.learner_id)
    )
    const teacherSummaries: TeacherSummary[] = (teachersResult.data ?? []).flatMap(teacher => {
      const assignedIds = new Set(
        assignments
          .filter(assignment => assignment.teacher_id === teacher.id)
          .map(assignment => assignment.learner_id)
      )
      if (assignedIds.size === 0) return []

      const completed = progress.filter(
        row => assignedIds.has(row.learner_id) && row.status === 'completed'
      ).length
      const possible = assignedIds.size * modules.length

      return [{
        teacherName: teacher.full_name || 'Anonymous',
        learnerCount: assignedIds.size,
        avgProgress: percentage(completed, possible),
      }]
    })

    const recentActivity: RecentActivity[] = (recentActivityResult.data ?? []).map(row => ({
      id: row.id,
      userFullName: (row.users as { full_name: string | null } | null)?.full_name ?? null,
      event: row.event,
      entityType: row.entity_type,
      createdAt: row.created_at,
    }))

    const learnerStatuses = {
      completed: progress.filter(p => p.status === 'completed').length,
      inProgress: progress.filter(p => p.status === 'in_progress').length,
      notStarted: progress.filter(p => p.status === 'not_started').length
    }

    return {
      success: true,
      data: {
        totalLearners: total,
        activeLearners,
        inactiveLearners: Math.max(0, total - activeLearners),
        completionRate: percentage(engagedLearners.size, total),
        moduleDropOff: moduleDropOff.sort((a, b) => b.dropOffRate - a.dropOffRate).slice(0, 5),
        recentActivity,
        moduleAnalytics,
        teacherSummaries,
        learnerStatuses,
      },
    }
  } catch (err) {
    console.error('[getDashboardStats]', err)
    return { success: false, error: 'Dashboard unreachable' }
  }
}
