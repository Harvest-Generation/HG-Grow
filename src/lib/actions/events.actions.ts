'use server'

import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'
import {
  actionError,
  requireActiveUser,
  requireAdmin,
  requireEventManager,
  requireTeacherOrAdmin,
} from '@/lib/auth/authorization'
import { z } from 'zod'

const uuidSchema = z.string().uuid()
const uuidArraySchema = z.array(uuidSchema).max(500)

type EventEnrollmentRpc = {
  (
    fn: 'enroll_in_event_atomic',
    args: { actor_id: string; target_event_id: string }
  ): Promise<{
    data: {
      moduleId?: string
      alreadyEnrolled?: boolean
      progressStatus?: string
    } | null
    error: { message: string } | null
  }>
  (
    fn: 'add_learners_to_event_atomic',
    args: { actor_id: string; target_event_id: string; learner_ids: string[] }
  ): Promise<{
    data: {
      eventId?: string
      moduleId?: string
      addedCount?: number
    } | null
    error: { message: string } | null
  }>
}

async function assertSelectableEventTeacher(adminClient: ReturnType<typeof createAdminClient>, teacherId: string) {
  const { data: teacher, error } = await adminClient
    .from('users')
    .select('id, role, is_active, deleted_at')
    .eq('id', teacherId)
    .maybeSingle()

  if (error) throw error
  if (!teacher || !teacher.is_active || teacher.deleted_at || !['teacher', 'admin'].includes(teacher.role)) {
    throw new Error('Selected teacher is not available.')
  }
}

export async function getTeachersForEvent() {
  try {
    await requireAdmin()
    const adminClient = createAdminClient()

    const { data, error } = await adminClient
      .from('users')
      .select('id, full_name')
      .in('role', ['teacher', 'admin'])
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('full_name', { ascending: true })

    if (error) throw error
    return { isAdmin: true, teachers: data || [] }
  } catch (err) {
    console.error('[getTeachersForEvent]', err)
    return { isAdmin: false, teachers: [] }
  }
}

export async function createEvent(moduleId: string, name: string, assignedTeacherId?: string, startDate?: string, endDate?: string): Promise<ActionResult<{ eventId: string }>> {
  try {
    const parsedModuleId = uuidSchema.safeParse(moduleId)
    if (!parsedModuleId.success) return { success: false, error: 'Invalid module ID.' }

    const { user } = await requireTeacherOrAdmin()
    const adminClient = createAdminClient()

    const teacherId = user.role === 'teacher' ? user.id : assignedTeacherId

    if (user.role === 'admin' && !teacherId) {
      return { success: false, error: 'Admins must assign a teacher for the event.' }
    }

    if (!teacherId || !uuidSchema.safeParse(teacherId).success) {
      return { success: false, error: 'Invalid teacher ID.' }
    }

    await assertSelectableEventTeacher(adminClient, teacherId)

    const { data: moduleData, error: moduleError } = await adminClient
      .from('modules')
      .select('id, deleted_at')
      .eq('id', parsedModuleId.data)
      .maybeSingle()

    if (moduleError) throw moduleError
    if (!moduleData || moduleData.deleted_at) return { success: false, error: 'Module not found.' }

    const { data: event, error } = await adminClient
      .from('events')
      .insert({
        name,
        module_id: parsedModuleId.data,
        created_by: user.id,
        teacher_id: teacherId,
        start_date: startDate ? new Date(startDate).toISOString() : null,
        end_date: endDate ? new Date(endDate).toISOString() : null
      })
      .select('id')
      .single()

    if (error) throw error

    revalidatePath('/admin/modules')
    revalidatePath('/teacher/modules')

    return { success: true, data: { eventId: event.id } }
  } catch (err) {
    console.error('[createEvent]', err)
    return { success: false, error: actionError(err, err instanceof Error ? err.message : 'Failed to create event') }
  }
}

export async function updateEvent(
  eventId: string,
  name: string,
  assignedTeacherId?: string,
  startDate?: string,
  endDate?: string
): Promise<ActionResult<void>> {
  try {
    const parsedEventId = uuidSchema.safeParse(eventId)
    if (!parsedEventId.success) return { success: false, error: 'Invalid event ID.' }

    const { adminClient, user } = await requireEventManager(parsedEventId.data)

    const updateData: {
      name: string
      start_date: string | null
      end_date: string | null
      teacher_id?: string
    } = {
      name,
      start_date: startDate ? new Date(startDate).toISOString() : null,
      end_date: endDate ? new Date(endDate).toISOString() : null
    }

    if (user.role === 'admin' && assignedTeacherId) {
      if (!uuidSchema.safeParse(assignedTeacherId).success) {
        return { success: false, error: 'Invalid teacher ID.' }
      }
      await assertSelectableEventTeacher(adminClient, assignedTeacherId)
      updateData.teacher_id = assignedTeacherId
    }

    const { error: updateError } = await adminClient
      .from('events')
      .update(updateData)
      .eq('id', parsedEventId.data)

    if (updateError) throw updateError

    revalidatePath('/admin/events')
    revalidatePath('/teacher/events')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateEvent]', err)
    return { success: false, error: actionError(err, err instanceof Error ? err.message : 'Failed to update event.') }
  }
}

export async function enrollInEvent(eventId: string): Promise<ActionResult<{ moduleId: string }>> {
  try {
    const parsedEventId = uuidSchema.safeParse(eventId)
    if (!parsedEventId.success) return { success: false, error: 'Invalid event ID.' }

    const { supabase, user } = await requireActiveUser()
    const rpc = supabase.rpc as unknown as EventEnrollmentRpc
    const { data, error } = await rpc('enroll_in_event_atomic', {
      actor_id: user.id,
      target_event_id: parsedEventId.data,
    })

    if (error) throw error
    if (!data?.moduleId) throw new Error('Enrollment did not return a module ID')

    revalidatePath('/learner/modules')
    revalidatePath('/learner')

    return { success: true, data: { moduleId: data.moduleId } }
  } catch (err: any) {
    console.error('[enrollInEvent]', err)
    return { success: false, error: actionError(err, err?.message || 'Failed to enroll in event') }
  }
}

export async function getEvents() {
  try {
    const { user } = await requireActiveUser()
    const supabase = await createServerClient()

    let query = supabase
      .from('events')
      .select('*, modules(title), creator:users!events_created_by_fkey(full_name), teacher:users!events_teacher_id_fkey(full_name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })

    if (user.role === 'teacher') {
      query = query.or(`teacher_id.eq.${user.id},created_by.eq.${user.id}`)
    }

    const { data, error } = await query
    if (error) throw error
    return data || []
  } catch (err) {
    console.error('[getEvents]', err)
    return []
  }
}

export async function deleteEvent(eventId: string): Promise<ActionResult> {
  try {
    const parsedEventId = uuidSchema.safeParse(eventId)
    if (!parsedEventId.success) return { success: false, error: 'Invalid event ID.' }

    const { adminClient } = await requireEventManager(parsedEventId.data)

    const { error } = await adminClient
      .from('events')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', parsedEventId.data)

    if (error) throw error

    revalidatePath('/admin/events')
    revalidatePath('/teacher/events')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteEvent]', err)
    return { success: false, error: actionError(err, 'Failed to delete event') }
  }
}

export async function getEventDetails(eventId: string) {
  try {
    const parsedEventId = uuidSchema.safeParse(eventId)
    if (!parsedEventId.success) return null
    const { adminClient } = await requireEventManager(parsedEventId.data)
    
    // Parallelize fetching event details and attendances
    const [eventResult, attResult] = await Promise.all([
      adminClient
        .from('events')
        .select('*, modules(title)')
        .eq('id', parsedEventId.data)
        .single(),
      adminClient
        .from('event_attendances')
        .select('joined_at, users(id, full_name, email)')
        .eq('event_id', parsedEventId.data)
        .order('joined_at', { ascending: false })
    ])

    const { data: event, error: eventError } = eventResult
    if (eventError || !event) return null

    const { data: attendances, error: attError } = attResult
    if (attError) throw attError

    const learnerIds = (attendances || []).map(a => (a.users as any)?.id).filter(Boolean)
    
    const progressMap = new Map()
    if (learnerIds.length > 0) {
       const { data: progress } = await adminClient
         .from('learner_progress')
         .select('learner_id, status')
         .eq('module_id', event.module_id)
         .in('learner_id', learnerIds)

       if (progress) {
         progress.forEach(p => progressMap.set(p.learner_id, p.status))
       }
    }

    const attendancesWithStatus = (attendances || []).map(att => ({
      ...att,
      status: progressMap.get((att.users as any)?.id) || 'not_started'
    }))

    return {
      ...event,
      attendances: attendancesWithStatus
    }
  } catch (err) {
    console.error('[getEventDetails]', err)
    return null
  }
}

export async function addLearnersToEvent(eventId: string, learnerIds: string[]): Promise<ActionResult> {
  try {
    const parsedEventId = uuidSchema.safeParse(eventId)
    const parsedLearnerIds = uuidArraySchema.safeParse(learnerIds)
    if (!parsedEventId.success || !parsedLearnerIds.success) {
      return { success: false, error: 'Invalid event or learner IDs.' }
    }

    const uniqueLearnerIds = Array.from(new Set(parsedLearnerIds.data))
    if (uniqueLearnerIds.length === 0) return { success: true, data: undefined }

    const { adminClient, user } = await requireEventManager(parsedEventId.data)
    const rpc = adminClient.rpc as unknown as EventEnrollmentRpc
    const { error } = await rpc('add_learners_to_event_atomic', {
      actor_id: user.id,
      target_event_id: parsedEventId.data,
      learner_ids: uniqueLearnerIds,
    })

    if (error) throw error

    revalidatePath(`/admin/events/${parsedEventId.data}`)
    revalidatePath(`/teacher/events/${parsedEventId.data}`)

    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[addLearnersToEvent]', err)
    return { success: false, error: err?.message || 'Failed to manually add learners to event' }
  }
}
