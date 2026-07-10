'use server'

import { createServerClient } from '@/lib/supabase/server'
import { subDays, formatDistanceToNow } from 'date-fns'
import type { ActionResult } from '@/lib/types/app.types'

export interface TeacherLearner {
  id: string
  fullName: string | null
  avatarUrl: string | null
  currentModule: string | null
  progress: number
  status: 'active' | 'inactive'
  lastActive: string | null
}

export interface TeacherDashboardData {
  stats: {
    assignedLearners: number
    completedToday: number
    inactiveLearners: number
  }
  learners: TeacherLearner[]
  recentActivity: {
    id: string
    userName: string
    action: string
    time: string
    color: string
  }[]
}

export async function getTeacherDashboardData(): Promise<ActionResult<TeacherDashboardData>> {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Unauthenticated' }

    const teacherId = user.id
    const sevenDaysAgo = subDays(new Date(), 7).toISOString()
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // 1. Get assigned learners
    const { data: assignments, error: assignmentsError } = await adminClient
      .from('teacher_assignments')
      .select('learner_id, users!teacher_assignments_learner_id_fkey(id, full_name, avatar_url)')
      .eq('teacher_id', teacherId)
      .eq('is_active', true)

    if (assignmentsError) throw assignmentsError

    const learnerIds = assignments?.map(a => a.learner_id) || []
    if (learnerIds.length === 0) {
      return {
        success: true,
        data: {
          stats: { assignedLearners: 0, completedToday: 0, inactiveLearners: 0 },
          learners: [],
          recentActivity: []
        }
      }
    }

    // 2. Get learner progress and activity
    const { data: allProgress } = await supabase
      .from('learner_progress')
      .select('*, modules(title, parent_id, is_published, deleted_at)')
      .in('learner_id', learnerIds)

    const { data: allActivity } = await supabase
      .from('activity_logs')
      .select('user_id, created_at, event, users(full_name)')
      .in('user_id', learnerIds)
      .order('created_at', { ascending: false })

    const { count: publishedLessonCount } = await adminClient
      .from('modules')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', true)
      .not('parent_id', 'is', null)
      .is('deleted_at', null)

    const totalLessons = publishedLessonCount ?? 0

    // 3. Process learners
    const mappedLearners: TeacherLearner[] = (assignments ?? []).map(a => {
      const learner = a.users as any
      const learnerProgress = allProgress?.filter(
        p =>
          p.learner_id === learner.id &&
          p.modules?.parent_id &&
          p.modules.is_published &&
          !p.modules.deleted_at
      ) || []
      const latestActivity = allActivity?.find(act => act.user_id === learner.id)
      
      const completedModules = learnerProgress.filter(p => p.status === 'completed').length
      const currentModule = learnerProgress.find(p => p.status === 'in_progress')?.modules?.title || 'None'
      const isInactive = latestActivity ? new Date(latestActivity.created_at) < new Date(sevenDaysAgo) : true

      return {
        id: learner.id,
        fullName: learner.full_name,
        avatarUrl: learner.avatar_url,
        currentModule,
        progress: totalLessons > 0
          ? Math.min(100, Math.round((completedModules / totalLessons) * 100))
          : 0,
        status: isInactive ? 'inactive' : 'active',
        lastActive: latestActivity?.created_at ?? null
      }
    })

    // 4. Calculate stats
    const completedTodayCount = allProgress?.filter(p =>
      p.status === 'completed' &&
      p.modules?.parent_id &&
      p.modules.is_published &&
      !p.modules.deleted_at &&
      p.completed_at &&
      new Date(p.completed_at).getTime() >= today.getTime()
    ).length ?? 0

    const inactiveCount = mappedLearners.filter(l => l.status === 'inactive').length

    // 5. Recent Activity
    const recentActivity = (allActivity?.slice(0, 5) ?? []).map(act => {
      const userName = (act.users as any)?.full_name || 'Someone'
      let action = 'active'
      let color = 'bg-slate-900'

      if (act.event === 'module_completed') {
        action = 'completed a module'
        color = 'bg-emerald-400'
      } else if (act.event === 'module_started') {
        action = 'started a module'
        color = 'bg-primary'
      } else if (act.event === 'pdf_downloaded') {
        action = 'downloaded a PDF'
        color = 'bg-slate-400'
      }

      return {
        id: Math.random().toString(),
        userName,
        action,
        time: act.created_at,
        color
      }
    })

    return {
      success: true,
      data: {
        stats: {
          assignedLearners: learnerIds.length,
          completedToday: completedTodayCount,
          inactiveLearners: inactiveCount
        },
        learners: mappedLearners,
        recentActivity
      }
    }
  } catch (err) {
    console.error('[getTeacherDashboardData]', err)
    return { success: false, error: 'Internal system error' }
  }
}

export async function getTeachersList(): Promise<ActionResult<{ id: string; full_name: string | null }[]>> {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Unauthenticated' }

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { data, error } = await adminClient
      .from('users')
      .select('id, full_name')
      .eq('is_active', true)
      .is('deleted_at', null)
      .neq('id', user.id)
      .order('full_name')

    if (error) throw error

    return { success: true, data: data || [] }
  } catch (err) {
    console.error('[getTeachersList]', err)
    return { success: false, error: 'Failed to fetch teachers.' }
  }
}

export async function autoAssignTeacher(teacherId: string, moduleId?: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Unauthenticated' }

    if (!teacherId) return { success: true, data: undefined }

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // Ensure the teacher-learner relationship is active in teacher_assignments
    const { data: existing } = await adminClient
      .from('teacher_assignments')
      .select('id, is_active')
      .eq('learner_id', user.id)
      .eq('teacher_id', teacherId)
      .single()

    if (!existing) {
      const { error } = await adminClient
        .from('teacher_assignments')
        .insert({
          teacher_id: teacherId,
          learner_id: user.id,
          is_active: true
        })
      if (error) throw error
    } else if (!existing.is_active) {
      await adminClient
        .from('teacher_assignments')
        .update({ is_active: true })
        .eq('id', existing.id)
    }

    // If moduleId is provided, link this specific module to the chosen teacher
    if (moduleId) {
      // Create or update progress for this module to include the teacher_id
      const { data: existingProgress } = await adminClient
        .from('learner_progress')
        .select('id')
        .eq('learner_id', user.id)
        .eq('module_id', moduleId)
        .single()
        
      if (existingProgress) {
        await adminClient
          .from('learner_progress')
          .update({ teacher_id: teacherId })
          .eq('id', existingProgress.id)
      } else {
        await adminClient
          .from('learner_progress')
          .insert({
            learner_id: user.id,
            module_id: moduleId,
            status: 'in_progress',
            teacher_id: teacherId
          })
      }
    }

    // Upgrade role if necessary
    const { data: targetUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', teacherId)
      .single()

    if (targetUser && targetUser.role === 'learner') {
      await adminClient
        .from('users')
        .update({ role: 'teacher' })
        .eq('id', teacherId)
    }

    const { revalidatePath } = await import('next/cache')
    revalidatePath('/learner', 'layout')
    revalidatePath('/admin', 'layout')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[autoAssignTeacher]', err)
    return { success: false, error: 'Failed to assign teacher.' }
  }
}
