'use server'

import { createServerClient } from '@/lib/supabase/server'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'

export interface LearnerModule {
  id: string
  title: string
  module_code: string | null
  description: string | null
  category: string | null
  module_order: number
  estimated_minutes: number | null
  status: 'not_started' | 'in_progress' | 'completed'
  completed_at: string | null
  started_at: string | null
  version: number | null
  parent_id: string | null
  lessons?: LearnerModule[]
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
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Unauthenticated' }

    const userId = user.id

    // 1. Get published modules
    const { data: modules, error: modulesError } = await supabase
      .from('modules')
      .select('*, module_versions(*)')
      .eq('is_published', true)
      .is('deleted_at', null)
      .order('module_order', { ascending: true })

    if (modulesError) {
      console.error('[getLearnerDashboardData] Modules query failed:', JSON.stringify(modulesError, null, 2))
      return { success: false, error: modulesError.message }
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

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // 3. Get assigned teacher (use limit 1 in case they have multiple)
    const { data: assignment, error: assignmentError } = await adminClient
      .from('teacher_assignments')
      .select('teacher:users!teacher_assignments_teacher_id_fkey(full_name, avatar_url)')
      .eq('learner_id', userId)
      .eq('is_active', true)
      .limit(1)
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
    
    const mappedModules: LearnerModule[] = (modules || []).map(m => {
      const p = progressMap.get(m.id)
      const currentVersion = (m.module_versions as any[])?.find(v => v.is_current)
      
      return {
        id: m.id,
        title: m.title,
        module_code: m.module_code,
        description: m.description,
        category: m.category,
        module_order: m.module_order,
        estimated_minutes: m.estimated_minutes,
        status: (p?.status as any) ?? 'not_started',
        completed_at: p?.completed_at ?? null,
        started_at: p?.started_at ?? null,
        version: currentVersion?.version ?? null,
        parent_id: m.parent_id ?? null,
      }
    })

    // Group lessons under curriculum modules
    const curriculums = mappedModules.filter(m => !m.parent_id).sort((a, b) => a.module_order - b.module_order)
    const lessons = mappedModules.filter(m => m.parent_id)

    const nestedModules = curriculums.map(c => {
      return {
        ...c,
        lessons: lessons.filter(l => l.parent_id === c.id).sort((a, b) => a.module_order - b.module_order)
      }
    })

    const completedCount = mappedModules.filter(m => m.status === 'completed' && m.parent_id).length
    const totalCount = mappedModules.filter(m => m.parent_id).length
    const overallProgress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

    return {
      success: true,
      data: {
        progress: overallProgress,
        completedModules: completedCount,
        totalModules: totalCount,
        teacher,
        modules: nestedModules
      }
    }
  } catch (err) {
    console.error('[getLearnerDashboardData] Generic error:', err)
    return { success: false, error: 'Internal system error' }
  }
}
