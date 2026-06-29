'use server'

import { createServerClient } from '@/lib/supabase/server'
import { subDays, differenceInDays } from 'date-fns'
import type { ActionResult } from '@/lib/types/app.types'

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
  avgDaysToComplete: number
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
}

export async function getDashboardStats(): Promise<ActionResult<DashboardStats>> {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Unauthenticated' }

    const sevenDaysAgo = subDays(new Date(), 7).toISOString()

    // 1. Total learners
    const { count: totalLearners } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .in('role', ['learner', 'teacher'])
      .eq('is_active', true)
      .is('deleted_at', null)

    const total = totalLearners ?? 0

    // 2. Active learners
    const { data: activeIds } = await supabase
      .from('activity_logs')
      .select('user_id')
      .gte('created_at', sevenDaysAgo)

    const uniqueActiveIds = new Set(activeIds?.map(r => r.user_id) ?? [])
    const activeLearners = uniqueActiveIds.size
    const inactiveLearners = Math.max(0, total - activeLearners)

    // 3. Percentage of people actively learning the word (Community Engagement)
    const { data: progressLearners } = await supabase
      .from('learner_progress')
      .select('learner_id')
      .in('status', ['in_progress', 'completed'])

    const uniqueEngagedLearners = new Set(progressLearners?.map(p => p.learner_id) || [])
    const overallCompletionRate = total > 0 ? Math.round((uniqueEngagedLearners.size / total) * 100) : 0

    // 4. Module Analytics
    const { data: modules } = await supabase
      .from('modules')
      .select('id, title')
      .eq('is_published', true)
      .is('deleted_at', null)
      .order('module_order', { ascending: true })

    const { data: allProgressData } = await supabase
      .from('learner_progress')
      .select('module_id, learner_id, status, started_at, completed_at')

    const moduleAnalytics: ModuleAnalytics[] = []
    const moduleDropOff: ModuleDropOff[] = []

    for (const mod of modules ?? []) {
      const progressData = allProgressData?.filter(p => p.module_id === mod.id) ?? []

      const completed = progressData.filter(p => p.status === 'completed')
      const compRate = total > 0 ? Math.round((completed.length / total) * 100) : 0
      
      let totalDays = 0
      completed.forEach(p => {
        if (p.started_at && p.completed_at) {
          totalDays += differenceInDays(new Date(p.completed_at), new Date(p.started_at))
        }
      })
      const avgDays = completed.length > 0 ? Math.round(totalDays / completed.length) : 0

      moduleAnalytics.push({
        title: mod.title,
        completionRate: compRate,
        avgDaysToComplete: avgDays
      })

      moduleDropOff.push({
        id: mod.id,
        title: mod.title,
        totalLearners: total,
        completedCount: completed.length,
        dropOffRate: 100 - compRate
      })
    }

    // 5. Teacher Summaries
    const { data: teachers } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('role', 'teacher')
      .is('deleted_at', null)

    const { data: allAssignments } = await supabase
      .from('teacher_assignments')
      .select('teacher_id, learner_id')
      .eq('is_active', true)

    const activeModuleCount = modules?.length || 1

    const teacherSummaries: TeacherSummary[] = []
    for (const t of teachers ?? []) {
      const assignedIds = allAssignments
        ?.filter(a => a.teacher_id === t.id)
        .map(a => a.learner_id) || []
      
      if (assignedIds.length > 0) {
        const prog = allProgressData?.filter(p => assignedIds.includes(p.learner_id)) || []
        const completed = prog.filter(p => p.status === 'completed').length
        const avgProgress = Math.round((completed / (assignedIds.length * activeModuleCount)) * 100)

        teacherSummaries.push({
          teacherName: t.full_name || 'Anonymous',
          learnerCount: assignedIds.length,
          avgProgress
        })
      }
    }

    // 6. Recent Activity
    const { data: activityRows } = await supabase
      .from('activity_logs')
      .select('id, user_id, event, entity_type, created_at, users(full_name)')
      .order('created_at', { ascending: false })
      .limit(10)

    const recentActivity: RecentActivity[] = (activityRows ?? []).map(row => ({
      id: row.id,
      userFullName: (row.users as any)?.full_name ?? null,
      event: row.event,
      entityType: row.entity_type,
      createdAt: row.created_at,
    }))

    return {
      success: true,
      data: {
        totalLearners: total,
        activeLearners,
        inactiveLearners,
        completionRate: overallCompletionRate,
        moduleDropOff: moduleDropOff.sort((a, b) => b.dropOffRate - a.dropOffRate).slice(0, 5),
        recentActivity,
        moduleAnalytics,
        teacherSummaries
      },
    }
  } catch (err) {
    console.error('[getDashboardStats]', err)
    return { success: false, error: 'Dashboard unreachable' }
  }
}
