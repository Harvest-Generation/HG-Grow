'use server'

import { isSuperAdmin } from '@/lib/auth/roles'

import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'
import {
  actionError,
  requireActiveUser,
  requireSuperAdmin,
  requireEventManager,
  requireModuleTeachingPermission,
  requirePermission,
} from '@/lib/auth/authorization'
import { z } from 'zod'

const uuidSchema = z.string().uuid()
const uuidArraySchema = z.array(uuidSchema).max(500)

async function assertSelectableEventTeacher(adminClient: ReturnType<typeof createAdminClient>, teacherId: string) {
  const { data: teacher, error } = await adminClient
    .from('users')
    .select('id, role, is_active, deleted_at')
    .eq('id', teacherId)
    .maybeSingle()

  if (error) throw error
  if (!teacher || !teacher.is_active || teacher.deleted_at || !['admin', 'super_admin'].includes(teacher.role)) {
    throw new Error('Selected teacher is not available.')
  }
}

export async function getTeachersForEvent() {
  try {
    await requireSuperAdmin()
    const adminClient = createAdminClient()

    const { data, error } = await adminClient
      .from('users')
      .select('id, full_name')
      .in('role', ['admin', 'super_admin'])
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

    const { user } = await requirePermission('manage_sessions')
    await requireModuleTeachingPermission(parsedModuleId.data)
    const adminClient = createAdminClient()

    const teacherId = !isSuperAdmin(user.role) ? user.id : assignedTeacherId

    if (isSuperAdmin(user.role) && !teacherId) {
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

    if (isSuperAdmin(user.role) && assignedTeacherId) {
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

    const { user } = await requireActiveUser()
    const adminClient = createAdminClient()

    // 1. Fetch Event Details
    const { data: event, error: eventError } = await adminClient
      .from('events')
      .select('id, name, module_id, created_by, teacher_id, end_date, deleted_at')
      .eq('id', parsedEventId.data)
      .single()

    if (eventError || !event || event.deleted_at) return { success: false, error: 'Event not found or invalid' }

    if (event.end_date && new Date(event.end_date) < new Date()) {
      return { success: false, error: 'This event has ended.' }
    }

    // Parallelize independent queries to improve performance
    const [
      attendanceResult,
      cohortResult,
      currentProgressResult
    ] = await Promise.all([
      adminClient
        .from('event_attendances')
        .upsert({ event_id: event.id, learner_id: user.id }, { onConflict: 'event_id, learner_id' }),
      adminClient
        .from('learner_profiles')
        .upsert({ user_id: user.id, cohort_label: event.name }, { onConflict: 'user_id' }),
      adminClient
        .from('learner_progress')
        .select('id')
        .eq('learner_id', user.id)
        .eq('module_id', event.module_id)
        .maybeSingle()
    ])

    if (attendanceResult.error) {
      console.error('[enrollInEvent] attendanceError', attendanceResult.error)
      return { success: false, error: 'Failed to record event attendance' }
    }

    if (cohortResult.error) {
      console.error('[enrollInEvent] cohortError', cohortResult.error)
      return { success: false, error: 'Failed to update learner cohort' }
    }

    if (currentProgressResult.error) {
      console.error('[enrollInEvent] progressLookupError', currentProgressResult.error)
      return { success: false, error: 'Failed to load learner progress' }
    }

    const { data: currentProgress } = currentProgressResult

    if (!currentProgress) {
      const { error } = await adminClient.from('learner_progress').insert({
        learner_id: user.id,
        module_id: event.module_id,
        status: 'in_progress',
        teacher_id: event.teacher_id || event.created_by,
        cohort_label: event.name,
        started_at: new Date().toISOString()
      })
      if (error) throw error
    } else {
      const { error } = await adminClient.from('learner_progress').update({
        teacher_id: event.teacher_id || event.created_by,
        cohort_label: event.name
      }).eq('id', currentProgress.id)
      if (error) throw error
    }

    revalidatePath('/learner/modules')
    revalidatePath('/learner')

    return { success: true, data: { moduleId: event.module_id } }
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

    if (!isSuperAdmin(user.role)) {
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

    const { adminClient } = await requireEventManager(parsedEventId.data)

    const { data: event, error: eventError } = await adminClient
      .from('events')
      .select('id, name, module_id, created_by, teacher_id')
      .eq('id', parsedEventId.data)
      .single()

    if (eventError || !event) return { success: false, error: 'Event not found' }

    const { data: eligibleLearners, error: learnerError } = await adminClient
      .from('users')
      .select('id')
      .in('id', uniqueLearnerIds)
      .eq('role', 'user')
      .eq('is_active', true)
      .is('deleted_at', null)

    if (learnerError) throw learnerError
    if ((eligibleLearners || []).length !== uniqueLearnerIds.length) {
      return { success: false, error: 'One or more learners are not eligible.' }
    }
    
    // Add to event_attendances in bulk
    const attendances = uniqueLearnerIds.map(learnerId => ({
      event_id: event.id,
      learner_id: learnerId
    }))

    // Update learner cohort in bulk
    const profiles = uniqueLearnerIds.map(learnerId => ({
      user_id: learnerId,
      cohort_label: event.name
    }))

    // Parallelize bulk upserts and selects
    const [
      attendanceResult,
      profileResult,
      currentProgressesResult
    ] = await Promise.all([
      adminClient.from('event_attendances').upsert(attendances, { onConflict: 'event_id, learner_id' }),
      adminClient.from('learner_profiles').upsert(profiles, { onConflict: 'user_id' }),
      adminClient
        .from('learner_progress')
        .select('id, learner_id')
        .in('learner_id', uniqueLearnerIds)
        .eq('module_id', event.module_id)
    ])

    if (attendanceResult.error) {
      console.error('[addLearnersToEvent] attendanceError', attendanceResult.error)
      return { success: false, error: 'Failed to add attendance records' }
    }

    if (profileResult.error) {
      console.error('[addLearnersToEvent] profileError', profileResult.error)
      return { success: false, error: 'Failed to update learner profiles' }
    }

    if (currentProgressesResult.error) {
      console.error('[addLearnersToEvent] progressLookupError', currentProgressesResult.error)
      return { success: false, error: 'Failed to load learner progress' }
    }

    // Process Progresses
    const { data: currentProgresses } = currentProgressesResult
    const progressMap = new Map((currentProgresses || []).map(p => [p.learner_id, p]))
    const newProgresses = []
    const updateProgressIds = []

    for (const learnerId of uniqueLearnerIds) {
      const current = progressMap.get(learnerId)
      if (!current) {
        newProgresses.push({
          learner_id: learnerId,
          module_id: event.module_id,
          status: 'in_progress',
          teacher_id: event.teacher_id || event.created_by,
          cohort_label: event.name,
          started_at: new Date().toISOString()
        })
      } else {
        updateProgressIds.push(current.id)
      }
    }

    // Fire bulk writes in parallel
    const writePromises = []
    
    if (newProgresses.length > 0) {
      writePromises.push(adminClient.from('learner_progress').insert(newProgresses))
    }
    if (updateProgressIds.length > 0) {
      writePromises.push(
        adminClient.from('learner_progress').update({ 
          teacher_id: event.teacher_id || event.created_by,
          cohort_label: event.name 
        }).in('id', updateProgressIds)
      )
    }

    if (writePromises.length > 0) {
      const results = await Promise.all(writePromises)
      const writeError = results.find(result => result.error)?.error
      if (writeError) throw writeError
    }

    revalidatePath(`/admin/events/${parsedEventId.data}`)
    revalidatePath(`/teacher/events/${parsedEventId.data}`)

    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[addLearnersToEvent]', err)
    return { success: false, error: err?.message || 'Failed to manually add learners to event' }
  }
}
