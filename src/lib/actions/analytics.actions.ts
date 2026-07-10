'use server'

import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Json } from '@/lib/types/database.types'
import type { ActionResult, ActivityEvent } from '@/lib/types/app.types'

export interface AnalyticsData {
  totalLearners: number
  totalModules: number
  activeLearnerCount: number
  engagementRate: number
  learnersStarted: number
  overallCompletionRate: number
  averageCompletionTime: number | null
  assignmentCoverage: number
  unassignedLearners: number
  eventCount: number
  eventAttendanceCount: number
  activityByDay: {
    date: string
    label: string
    activeLearners: number
    events: number
  }[]
  modulePerformance: {
    id: string
    title: string
    started: number
    completed: number
    completionRate: number
  }[]
  teacherStats: {
    teacherName: string
    learnerCount: number
    learners: string[]
  }[]
  formalAssignments: {
    learnerName: string
    learnerEmail: string
    teacherName: string
  }[]
}

const LEARNER_ACTIVITY_EVENTS = new Set<ActivityEvent>([
  'user_login',
  'module_opened',
  'module_started',
  'module_completed',
  'pdf_downloaded',
])

function percentage(numerator: number, denominator: number) {
  return denominator > 0 ? Math.round((numerator / denominator) * 100) : 0
}

function isLearnerOriginatedActivity(event: ActivityEvent, metadata: Json | null) {
  if (!LEARNER_ACTIVITY_EVENTS.has(event)) return false
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') return true

  // Notes sent by a teacher/admin are distribution records, not learner activity.
  return (
    !('distributed_by' in metadata) &&
    metadata.action !== 'admin_created' &&
    metadata.learner_initiated !== false
  )
}

export async function getAdminAnalytics(): Promise<ActionResult<AnalyticsData>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller, error: callerError } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (callerError || caller?.role !== 'admin') {
      return { success: false, error: 'Unauthorized' }
    }

    // Use the service client only after authorization so analytics are not
    // silently truncated by row-level policies.
    const admin = createAdminClient()
    const now = new Date()
    const fourteenDaysAgo = new Date(now)
    fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 13)
    fourteenDaysAgo.setUTCHours(0, 0, 0, 0)
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    const [
      learnersResult,
      modulesResult,
      progressResult,
      activityResult,
      assignmentsResult,
      teachersResult,
      eventsResult,
      attendancesResult,
    ] = await Promise.all([
      admin
        .from('users')
        .select('id, full_name, email')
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
        .select('learner_id, module_id, status, started_at, completed_at, teacher_id'),
      admin
        .from('activity_logs')
        .select('user_id, event, created_at, metadata')
        .gte('created_at', fourteenDaysAgo.toISOString()),
      admin
        .from('teacher_assignments')
        .select('teacher_id, learner_id')
        .eq('is_active', true),
      admin
        .from('users')
        .select('id, full_name')
        .in('role', ['teacher', 'admin'])
        .eq('is_active', true)
        .is('deleted_at', null),
      admin
        .from('events')
        .select('id', { count: 'exact' })
        .is('deleted_at', null),
      admin
        .from('event_attendances')
        .select('id', { count: 'exact' }),
    ])

    const queryError = [
      learnersResult.error,
      modulesResult.error,
      progressResult.error,
      activityResult.error,
      assignmentsResult.error,
      teachersResult.error,
      eventsResult.error,
      attendancesResult.error,
    ].find(Boolean)
    if (queryError) throw queryError

    const learners = learnersResult.data ?? []
    const modules = modulesResult.data ?? []
    const learnerIds = new Set(learners.map(learner => learner.id))
    const moduleIds = new Set(modules.map(module => module.id))
    const learnerById = new Map(learners.map(learner => [learner.id, learner]))
    const teacherById = new Map(
      (teachersResult.data ?? []).map(teacher => [teacher.id, teacher.full_name || 'Unknown'])
    )

    // Roles describe permissions, not learning participation. Include every
    // active account, while excluding unpublished/parent modules.
    const progress = (progressResult.data ?? []).filter(
      row => learnerIds.has(row.learner_id) && moduleIds.has(row.module_id)
    )
    const startedProgress = progress.filter(
      row => row.status === 'in_progress' || row.status === 'completed'
    )
    const completedProgress = progress.filter(row => row.status === 'completed')
    const learnersStarted = new Set(startedProgress.map(row => row.learner_id)).size

    const completionDurations = completedProgress.flatMap(row => {
      if (!row.started_at || !row.completed_at) return []
      const duration = new Date(row.completed_at).getTime() - new Date(row.started_at).getTime()
      return duration >= 0 ? [duration / (1000 * 60 * 60)] : [] // Calculate in hours
    })
    const averageCompletionTime = completionDurations.length > 0
      ? Math.round(
          (completionDurations.reduce((sum, hours) => sum + hours, 0) /
            completionDurations.length) * 10
        ) / 10
      : null

    const validActivity = (activityResult.data ?? []).filter(
      row =>
        learnerIds.has(row.user_id) &&
        isLearnerOriginatedActivity(row.event, row.metadata)
    )
    const activeLearnerCount = new Set(
      validActivity
        .filter(row => new Date(row.created_at) >= sevenDaysAgo)
        .map(row => row.user_id)
    ).size

    const activityByDay = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(fourteenDaysAgo)
      date.setUTCDate(date.getUTCDate() + index)
      const key = date.toISOString().slice(0, 10)
      const rows = validActivity.filter(row => row.created_at.slice(0, 10) === key)

      return {
        date: key,
        label: date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
        activeLearners: new Set(rows.map(row => row.user_id)).size,
        events: rows.length,
      }
    })

    const activeAssignments = (assignmentsResult.data ?? []).filter(assignment =>
      learnerIds.has(assignment.learner_id)
    )
    const assignmentMap = new Map(activeAssignments.map(a => [a.learner_id, a.teacher_id]))

    // Add learners from progress if they don't have a formal assignment
    const sortedProgress = [...progress].sort((a, b) => 
      new Date(b.started_at || 0).getTime() - new Date(a.started_at || 0).getTime()
    )
    
    for (const p of sortedProgress) {
      if (p.teacher_id && !assignmentMap.has(p.learner_id)) {
        assignmentMap.set(p.learner_id, p.teacher_id)
      }
    }

    const assignedLearnerIds = new Set(assignmentMap.keys())

    const formalAssignments = Array.from(assignmentMap.entries()).map(([learnerId, teacherId]) => {
      const learner = learnerById.get(learnerId)
      return {
        learnerName: learner?.full_name || 'Unknown',
        learnerEmail: learner?.email || '',
        teacherName: teacherById.get(teacherId) || 'Unknown',
      }
    })

    const teacherMap = new Map<string, Set<string>>()
    for (const assignment of formalAssignments) {
      const learnersForTeacher = teacherMap.get(assignment.teacherName) ?? new Set<string>()
      learnersForTeacher.add(assignment.learnerName)
      teacherMap.set(assignment.teacherName, learnersForTeacher)
    }
    const teacherStats = Array.from(teacherMap, ([teacherName, assignedLearners]) => ({
      teacherName,
      learnerCount: assignedLearners.size,
      learners: Array.from(assignedLearners).sort(),
    })).sort((a, b) => b.learnerCount - a.learnerCount)

    const modulePerformance = modules.map(module => {
      const rows = progress.filter(row => row.module_id === module.id)
      const started = new Set(
        rows
          .filter(row => row.status === 'in_progress' || row.status === 'completed')
          .map(row => row.learner_id)
      ).size
      const completed = new Set(
        rows.filter(row => row.status === 'completed').map(row => row.learner_id)
      ).size

      return {
        id: module.id,
        title: module.title,
        started,
        completed,
        completionRate: percentage(completed, rows.length),
      }
    })

    const totalAssignedOpportunities = progress.length

    return {
      success: true,
      data: {
        totalLearners: learners.length,
        totalModules: modules.length,
        activeLearnerCount,
        engagementRate: percentage(activeLearnerCount, learners.length),
        learnersStarted,
        overallCompletionRate: percentage(completedProgress.length, totalAssignedOpportunities),
        averageCompletionTime,
        assignmentCoverage: percentage(assignedLearnerIds.size, learners.length),
        unassignedLearners: Math.max(0, learners.length - assignedLearnerIds.size),
        eventCount: eventsResult.count ?? 0,
        eventAttendanceCount: attendancesResult.count ?? 0,
        activityByDay,
        modulePerformance,
        teacherStats,
        formalAssignments,
      },
    }
  } catch (err) {
    console.error('[getAdminAnalytics]', err)
    return { success: false, error: 'Failed to load analytics' }
  }
}
