'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types/app.types'

export interface AnalyticsData {
  totalLearners: number
  totalModules: number
  whatsappRequests: number
  teacherStats: {
    teacherName: string
    requestCount: number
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

    // 1. Basic Counts
    const [{ count: learnersCount }, { count: modulesCount }, { count: whatsappCount }] = await Promise.all([
      supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'learner'),
      supabase.from('modules').select('*', { count: 'exact', head: true }).eq('is_published', true),
      supabase.from('whatsapp_logs').select('*', { count: 'exact', head: true }).eq('template_name', 'shepherd_study_note')
    ])

    // 2. Fetch WhatsApp Logs to extract Teacher groupings
    const { data: whatsappLogs } = await supabase
      .from('whatsapp_logs')
      .select('payload, users (full_name)')
      .eq('template_name', 'shepherd_study_note')

    const teacherMap: Record<string, { count: number; learners: Set<string> }> = {}
    
    if (whatsappLogs) {
      for (const log of whatsappLogs) {
        const payload = log.payload as any
        const teacherName = payload?.teacher_name || 'Unassigned / Unknown'
        const learnerName = (log.users as any)?.full_name || 'Unknown Learner'
        
        if (!teacherMap[teacherName]) {
          teacherMap[teacherName] = { count: 0, learners: new Set() }
        }
        teacherMap[teacherName].count += 1
        teacherMap[teacherName].learners.add(learnerName)
      }
    }

    const teacherStats = Object.entries(teacherMap)
      .map(([name, data]) => ({
        teacherName: name,
        requestCount: data.count,
        learners: Array.from(data.learners)
      }))
      .sort((a, b) => b.requestCount - a.requestCount)

    // 3. Try to fetch Formal Teacher Assignments if they exist
    let formalAssignments: AnalyticsData['formalAssignments'] = []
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
      }
    } catch (e) {
      // Table might not be fully populated or used yet, gracefully fallback
      console.warn('Could not fetch teacher_assignments', e)
    }

    return {
      success: true,
      data: {
        totalLearners: learnersCount || 0,
        totalModules: modulesCount || 0,
        whatsappRequests: whatsappCount || 0,
        teacherStats,
        formalAssignments
      }
    }
  } catch (err) {
    console.error('[getAdminAnalytics]', err)
    return { success: false, error: 'Failed to load analytics' }
  }
}
