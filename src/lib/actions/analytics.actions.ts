'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types/app.types'

export interface AnalyticsData {
  totalLearners: number
  totalModules: number
  activeLearnerCount: number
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

export async function getAdminAnalytics(): Promise<ActionResult<AnalyticsData>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    // Authorize caller
    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', session.user.id)
      .single()
    
    if (!caller || caller.role !== 'admin') {
      return { success: false, error: 'Unauthorized' }
    }

    // 1. Basic Counts — modules counts only leaf modules (with parent_id), not tracks
    const [{ count: learnersCount }, { count: modulesCount }, { count: activeLearnerCount }] = await Promise.all([
      supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'learner').eq('is_active', true).is('deleted_at', null),
      supabase.from('modules').select('*', { count: 'exact', head: true }).eq('is_published', true).not('parent_id', 'is', null).is('deleted_at', null),
      supabase.from('activity_logs').select('user_id', { count: 'exact', head: false }).gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    ])

    // Count distinct active learners from activity_logs in last 7 days
    const { data: recentActivityData } = await supabase
      .from('activity_logs')
      .select('user_id')
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    
    const distinctActiveUsers = new Set(recentActivityData?.map(r => r.user_id) || []).size

    // 2. Fetch Formal Teacher Assignments with learner details
    let formalAssignments: AnalyticsData['formalAssignments'] = []
    let teacherStats: AnalyticsData['teacherStats'] = []

    try {
      const { data: assignments } = await supabase
        .from('teacher_assignments')
        .select(`
          is_active,
          learner:learner_id (full_name, email),
          teacher:teacher_id (full_name)
        `)
        .eq('is_active', true)
      
      if (assignments) {
        formalAssignments = assignments.map((a: any) => ({
          learnerName: a.learner?.full_name || 'Unknown',
          learnerEmail: a.learner?.email || '',
          teacherName: a.teacher?.full_name || 'Unknown'
        }))

        // Build teacher stats from formal assignments
        const teacherMap: Record<string, { learners: string[] }> = {}
        for (const a of formalAssignments) {
          if (!teacherMap[a.teacherName]) teacherMap[a.teacherName] = { learners: [] }
          teacherMap[a.teacherName].learners.push(a.learnerName)
        }
        teacherStats = Object.entries(teacherMap).map(([name, data]) => ({
          teacherName: name,
          learnerCount: data.learners.length,
          learners: data.learners
        })).sort((a, b) => b.learnerCount - a.learnerCount)
      }
    } catch (e) {
      console.warn('Could not fetch teacher_assignments', e)
    }

    return {
      success: true,
      data: {
        totalLearners: learnersCount || 0,
        totalModules: modulesCount || 0,
        activeLearnerCount: distinctActiveUsers,
        teacherStats,
        formalAssignments
      }
    }
  } catch (err) {
    console.error('[getAdminAnalytics]', err)
    return { success: false, error: 'Failed to load analytics' }
  }
}
