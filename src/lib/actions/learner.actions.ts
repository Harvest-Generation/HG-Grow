'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types/app.types'

export interface LearnerModule {
  id: string
  title: string
  description: string | null
  category: string | null
  module_order: number
  estimated_minutes: number | null
  status: 'not_started' | 'in_progress' | 'completed'
  completed_at: string | null
  started_at: string | null
  version: number | null
}

export interface LearnerDashboardData {
  progress: number
  completedModules: number
  totalModules: number
  teacher: {
    fullName: string | null
    avatarUrl: string | null
  } | null
  modules: LearnerModule[]
}

export async function getLearnerDashboardData(): Promise<ActionResult<LearnerDashboardData>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    const userId = session.user.id

    // 1. Get published modules
    // DEBUG: We fetch without join first to see if it's the join failing
    const { data: modules, error: modulesError } = await supabase
      .from('modules')
      .select('*')
      .eq('is_published', true)
      .is('deleted_at', null)
      .order('module_order', { ascending: true })

    if (modulesError) {
      console.error('[getLearnerDashboardData] Modules query failed:', JSON.stringify(modulesError, null, 2))
      return { success: false, error: modulesError.message }
    }

    // Fetch versions separately if needed to isolate errors
    const moduleIds = modules.map(m => m.id)
    const { data: versions, error: versionsError } = await supabase
      .from('module_versions')
      .select('*')
      .in('module_id', moduleIds)
      .eq('is_current', true)

    if (versionsError) {
      console.error('[getLearnerDashboardData] Versions query failed:', JSON.stringify(versionsError, null, 2))
    }

    // 2. Get learner progress
    const { data: progress, error: progressError } = await supabase
      .from('learner_progress')
      .select('*')
      .eq('learner_id', userId)

    if (progressError) {
      console.error('[getLearnerDashboardData] Progress query failed:', JSON.stringify(progressError, null, 2))
      return { success: false, error: progressError.message }
    }

    // 3. Get assigned teacher
    const { data: assignment, error: assignmentError } = await supabase
      .from('teacher_assignments')
      .select('teacher:users!teacher_id(full_name, avatar_url)')
      .eq('learner_id', userId)
      .eq('is_active', true)
      .maybeSingle()

    if (assignmentError) {
      console.error('[getLearnerDashboardData] Assignment query failed:', JSON.stringify(assignmentError, null, 2))
    }

    const teacherData = assignment?.teacher as any
    const teacher = teacherData 
      ? { fullName: teacherData.full_name, avatarUrl: teacherData.avatar_url } 
      : null

    // 4. Map data
    const progressMap = new Map(progress?.map(p => [p.module_id, p]))
    const versionsMap = new Map(versions?.map(v => [v.module_id, v]))
    
    const mappedModules: LearnerModule[] = (modules || []).map(m => {
      const p = progressMap.get(m.id)
      const currentVersion = versionsMap.get(m.id)
      
      return {
        id: m.id,
        title: m.title,
        description: m.description,
        category: m.category,
        module_order: m.module_order,
        estimated_minutes: m.estimated_minutes,
        status: (p?.status as any) ?? 'not_started',
        completed_at: p?.completed_at ?? null,
        started_at: p?.started_at ?? null,
        version: currentVersion?.version ?? null,
      }
    })

    const completedCount = mappedModules.filter(m => m.status === 'completed').length
    const totalCount = mappedModules.length
    const overallProgress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

    return {
      success: true,
      data: {
        progress: overallProgress,
        completedModules: completedCount,
        totalModules: totalCount,
        teacher,
        modules: mappedModules
      }
    }
  } catch (err) {
    console.error('[getLearnerDashboardData] Generic error:', err)
    return { success: false, error: 'Internal server error' }
  }
}
