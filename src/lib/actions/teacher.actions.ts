'use server'

import { isAdmin } from '@/lib/auth/roles'

import { createServerClient } from '@/lib/supabase/server'
import { subDays, formatDistanceToNow } from 'date-fns'
import type { ActionResult } from '@/lib/types/app.types'
import { actionError, requireActiveUser, requireTeacherOrAdmin } from '@/lib/auth/authorization'
import { z } from 'zod'

const optionalUuidSchema = z.string().uuid().optional()
const uuidSchema = z.string().uuid()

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
    const { user } = await requireTeacherOrAdmin()
    const supabase = await createServerClient()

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
    return { success: false, error: actionError(err, 'Internal system error') }
  }
}

export async function getTeachersList(moduleId?: string): Promise<ActionResult<{ id: string; full_name: string | null }[]>> {
  try {
    const { user } = await requireActiveUser()

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { data, error } = await adminClient
      .from('users')
      .select('id, full_name')
      .in('role', ['admin', 'super_admin'])
      .eq('is_active', true)
      .is('deleted_at', null)
      .neq('id', user.id)
      .order('full_name')

    if (error) throw error

    if (moduleId) {
      const parsed = uuidSchema.parse(moduleId)
      const { data: grants, error: grantError } = await adminClient.from('module_teaching_permissions')
        .select('user_id').eq('module_id', parsed)
      if (grantError) throw grantError
      const { data: superAdmins, error: superError } = await adminClient.from('users')
        .select('id').eq('role', 'super_admin').eq('is_active', true).is('deleted_at', null)
      if (superError) throw superError
      const allowed = new Set([...(grants || []).map(row => row.user_id), ...(superAdmins || []).map(row => row.id)])
      return { success: true, data: (data || []).filter(teacher => allowed.has(teacher.id)) }
    }
    return { success: true, data: data || [] }
  } catch (err) {
    console.error('[getTeachersList]', err)
    return { success: false, error: actionError(err, 'Failed to fetch teachers.') }
  }
}

export async function autoAssignTeacher(teacherId: string, moduleId?: string): Promise<ActionResult> {
  try {
    const parsedTeacherId = uuidSchema.safeParse(teacherId)
    const parsedModuleId = optionalUuidSchema.safeParse(moduleId)

    if (!teacherId) return { success: true, data: undefined }
    if (!parsedTeacherId.success || !parsedModuleId.success) {
      return { success: false, error: 'Invalid teacher or module ID.' }
    }

    const { user } = await requireActiveUser()

    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    const { data: teacher, error: teacherError } = await adminClient
      .from('users')
      .select('id, role, is_active, deleted_at')
      .eq('id', parsedTeacherId.data)
      .maybeSingle()

    if (teacherError) throw teacherError
    if (!teacher || !isAdmin(teacher.role) || !teacher.is_active || teacher.deleted_at) {
      return { success: false, error: 'Selected teacher is not available.' }
    }

    if (parsedModuleId.data && teacher.role !== 'super_admin') {
      const { data: grant, error: grantError } = await adminClient.from('module_teaching_permissions')
        .select('id').eq('user_id', teacher.id).eq('module_id', parsedModuleId.data).maybeSingle()
      if (grantError) throw grantError
      if (!grant) return { success: false, error: 'Selected Admin cannot teach this module.' }
    }

    // Ensure the teacher-learner relationship is active in teacher_assignments
    const { data: existing, error: existingError } = await adminClient
      .from('teacher_assignments')
      .select('id, is_active')
      .eq('learner_id', user.id)
      .eq('teacher_id', parsedTeacherId.data)
      .maybeSingle()

    if (existingError) throw existingError

    if (!existing) {
      const { error } = await adminClient
        .from('teacher_assignments')
        .insert({
          teacher_id: parsedTeacherId.data,
          learner_id: user.id,
          assigned_by: user.id,
          is_active: true
        })
      if (error) throw error
    } else if (!existing.is_active) {
      const { error } = await adminClient
        .from('teacher_assignments')
        .update({ is_active: true })
        .eq('id', existing.id)
      if (error) throw error
    }

    // If moduleId is provided, link this specific module to the chosen teacher
    if (parsedModuleId.data) {
      const { data: moduleData, error: moduleError } = await adminClient
        .from('modules')
        .select('id, is_published, deleted_at')
        .eq('id', parsedModuleId.data)
        .maybeSingle()

      if (moduleError) throw moduleError
      if (!moduleData || !moduleData.is_published || moduleData.deleted_at) {
        return { success: false, error: 'Module is not available.' }
      }

      // Create or update progress for this module to include the teacher_id
      const { data: existingProgress, error: progressLookupError } = await adminClient
        .from('learner_progress')
        .select('id, status')
        .eq('learner_id', user.id)
        .eq('module_id', parsedModuleId.data)
        .maybeSingle()

      if (progressLookupError) throw progressLookupError
        
      if (existingProgress) {
        const { error } = await adminClient
          .from('learner_progress')
          .update({ teacher_id: parsedTeacherId.data })
          .eq('id', existingProgress.id)
        if (error) throw error
      } else {
        const { error } = await adminClient
          .from('learner_progress')
          .insert({
            learner_id: user.id,
            module_id: parsedModuleId.data,
            status: 'not_started',
            teacher_id: parsedTeacherId.data
          })
        if (error) throw error
      }
    }

    const { revalidatePath } = await import('next/cache')
    revalidatePath('/learner', 'layout')
    revalidatePath('/admin', 'layout')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[autoAssignTeacher]', err)
    return { success: false, error: actionError(err, 'Failed to assign teacher.') }
  }
}
