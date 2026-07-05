'use server'

import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'

export async function getTeachersForEvent() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { isAdmin: false, teachers: [] }

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller || caller.role !== 'admin') return { isAdmin: false, teachers: [] }

    const { data, error } = await supabase
      .from('users')
      .select('id, full_name')
      .in('role', ['teacher', 'admin'])
      .eq('is_active', true)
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
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    // Check if admin or teacher
    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller || (caller.role !== 'admin' && caller.role !== 'teacher')) {
      return { success: false, error: 'Unauthorized to create events' }
    }

    const teacherId = caller.role === 'teacher' ? user.id : assignedTeacherId

    if (caller.role === 'admin' && !teacherId) {
      return { success: false, error: 'Admins must assign a teacher for the event.' }
    }

    const { data: event, error } = await supabase
      .from('events')
      .insert({
        name,
        module_id: moduleId,
        created_by: user.id,
        teacher_id: teacherId as string,
        start_date: startDate ? new Date(startDate).toISOString() : null,
        end_date: endDate ? new Date(endDate).toISOString() : null
      })
      .select('id')
      .single()

    if (error) throw error

    revalidatePath('/admin/modules')
    revalidatePath('/teacher/modules')

    return { success: true, data: { eventId: event.id } }
  } catch (err: any) {
    console.error('[createEvent]', err)
    return { success: false, error: 'Failed to create event' }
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
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    // Check if admin or teacher
    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller || (caller.role !== 'admin' && caller.role !== 'teacher')) {
      return { success: false, error: 'Unauthorized to edit events' }
    }

    const { data: existing, error: getError } = await supabase
      .from('events')
      .select('created_by, teacher_id')
      .eq('id', eventId)
      .single()

    if (getError || !existing) {
      return { success: false, error: 'Event not found' }
    }

    if (caller.role === 'teacher' && existing.created_by !== user.id && existing.teacher_id !== user.id) {
      return { success: false, error: 'You can only edit events you created or are assigned to' }
    }

    const updateData: any = {
      name,
      start_date: startDate ? new Date(startDate).toISOString() : null,
      end_date: endDate ? new Date(endDate).toISOString() : null
    }

    if (caller.role === 'admin' && assignedTeacherId) {
      updateData.teacher_id = assignedTeacherId
    }

    const adminClient = await createAdminClient()
    const { error: updateError } = await adminClient
      .from('events')
      .update(updateData)
      .eq('id', eventId)

    if (updateError) throw updateError

    revalidatePath('/admin/events')
    revalidatePath('/teacher/events')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[updateEvent]', err)
    return { success: false, error: 'Failed to update event.' }
  }
}

export async function enrollInEvent(eventId: string): Promise<ActionResult<{ moduleId: string }>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated. Please log in.' }

    // 1. Fetch Event Details
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('id, name, module_id, created_by, teacher_id, end_date')
      .eq('id', eventId)
      .single()

    if (eventError || !event) return { success: false, error: 'Event not found or invalid' }

    if (event.end_date && new Date(event.end_date) < new Date()) {
      return { success: false, error: 'This event has ended.' }
    }

    // Use admin client for upserts/cross-user updates to bypass RLS restrictions
    const adminClient = createAdminClient()
    
    // Parallelize independent queries to improve performance
    const [
      attendanceResult,
      cohortResult,
      existingAssignmentResult,
      currentProgressResult
    ] = await Promise.all([
      adminClient
        .from('event_attendances')
        .upsert({ event_id: event.id, learner_id: user.id }, { onConflict: 'event_id, learner_id' }),
      adminClient
        .from('learner_profiles')
        .upsert({ user_id: user.id, cohort_label: event.name }, { onConflict: 'user_id' }),
      adminClient
        .from('teacher_assignments')
        .select('id, is_active')
        .eq('learner_id', user.id)
        .eq('teacher_id', event.teacher_id || event.created_by)
        .maybeSingle(),
      adminClient
        .from('learner_progress')
        .select('id')
        .eq('learner_id', user.id)
        .eq('module_id', event.module_id)
        .maybeSingle()
    ])

    if (attendanceResult.error) {
      console.error('[enrollInEvent] attendanceError', attendanceResult.error)
    }

    const { data: existingAssignment } = existingAssignmentResult
    const { data: currentProgress } = currentProgressResult

    // Parallelize dependent updates
    const updates = []
    
    if (!existingAssignment) {
      updates.push(
        adminClient.from('teacher_assignments').insert({
          teacher_id: event.teacher_id || event.created_by,
          learner_id: user.id,
          is_active: true
        })
      )
    } else if (!existingAssignment.is_active) {
      updates.push(
        adminClient.from('teacher_assignments').update({ is_active: true }).eq('id', existingAssignment.id)
      )
    }

    if (!currentProgress) {
      updates.push(
        adminClient.from('learner_progress').insert({
          learner_id: user.id,
          module_id: event.module_id,
          status: 'in_progress',
          teacher_id: event.teacher_id || event.created_by,
          started_at: new Date().toISOString()
        })
      )
    } else {
      updates.push(
        adminClient.from('learner_progress').update({ teacher_id: event.teacher_id || event.created_by }).eq('id', currentProgress.id)
      )
    }

    if (updates.length > 0) {
      await Promise.all(updates)
    }

    revalidatePath('/learner/modules')
    revalidatePath('/learner')

    return { success: true, data: { moduleId: event.module_id } }
  } catch (err: any) {
    console.error('[enrollInEvent]', err)
    return { success: false, error: err?.message || 'Failed to enroll in event' }
  }
}

export async function getEvents() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller) return []

    let query = supabase
      .from('events')
      .select('*, modules(title), creator:users!events_created_by_fkey(full_name), teacher:users!events_teacher_id_fkey(full_name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })

    if (caller.role === 'teacher') {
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
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { error } = await supabase
      .from('events')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', eventId)

    if (error) throw error

    revalidatePath('/admin/events')
    revalidatePath('/teacher/events')

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[deleteEvent]', err)
    return { success: false, error: 'Failed to delete event' }
  }
}

export async function getEventDetails(eventId: string) {
  try {
    const supabase = await createServerClient()
    
    // Parallelize fetching event details and attendances
    const [eventResult, attResult] = await Promise.all([
      supabase
        .from('events')
        .select('*, modules(title)')
        .eq('id', eventId)
        .single(),
      supabase
        .from('event_attendances')
        .select('joined_at, users(id, full_name, email)')
        .eq('event_id', eventId)
        .order('joined_at', { ascending: false })
    ])

    const { data: event, error: eventError } = eventResult
    if (eventError || !event) return null

    const { data: attendances, error: attError } = attResult
    if (attError) throw attError

    const learnerIds = (attendances || []).map(a => (a.users as any)?.id).filter(Boolean)
    
    const progressMap = new Map()
    if (learnerIds.length > 0) {
       const { data: progress } = await supabase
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
    if (!learnerIds || learnerIds.length === 0) return { success: true, data: undefined }

    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller || (caller.role !== 'admin' && caller.role !== 'teacher')) {
      return { success: false, error: 'Unauthorized' }
    }

    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('id, name, module_id, created_by, teacher_id')
      .eq('id', eventId)
      .single()

    if (eventError || !event) return { success: false, error: 'Event not found' }

    const adminClient = createAdminClient()
    
    // Add to event_attendances in bulk
    const attendances = learnerIds.map(learnerId => ({
      event_id: event.id,
      learner_id: learnerId
    }))

    // Update learner cohort in bulk
    const profiles = learnerIds.map(learnerId => ({
      user_id: learnerId,
      cohort_label: event.name
    }))

    // Parallelize bulk upserts and selects
    const [
      attendanceResult,
      profileResult,
      existingAssignmentsResult,
      currentProgressesResult
    ] = await Promise.all([
      adminClient.from('event_attendances').upsert(attendances, { onConflict: 'event_id, learner_id' }),
      adminClient.from('learner_profiles').upsert(profiles, { onConflict: 'user_id' }),
      adminClient
        .from('teacher_assignments')
        .select('id, learner_id, is_active')
        .in('learner_id', learnerIds)
        .eq('teacher_id', event.teacher_id || event.created_by),
      adminClient
        .from('learner_progress')
        .select('id, learner_id')
        .in('learner_id', learnerIds)
        .eq('module_id', event.module_id)
    ])

    if (attendanceResult.error) {
      console.error('[addLearnersToEvent] attendanceError', attendanceResult.error)
      return { success: false, error: 'Failed to add attendance records' }
    }

    // Process Assignments
    const { data: existingAssignments } = existingAssignmentsResult
    const existingMap = new Map((existingAssignments || []).map(a => [a.learner_id, a]))
    const newAssignments = []
    const updateAssignments = []

    for (const learnerId of learnerIds) {
      const existing = existingMap.get(learnerId)
      if (!existing) {
        newAssignments.push({
          teacher_id: event.teacher_id || event.created_by,
          learner_id: learnerId,
          is_active: true
        })
      } else if (!existing.is_active) {
        updateAssignments.push(existing.id)
      }
    }

    // Process Progresses
    const { data: currentProgresses } = currentProgressesResult
    const progressMap = new Map((currentProgresses || []).map(p => [p.learner_id, p]))
    const newProgresses = []
    const updateProgressIds = []

    for (const learnerId of learnerIds) {
      const current = progressMap.get(learnerId)
      if (!current) {
        newProgresses.push({
          learner_id: learnerId,
          module_id: event.module_id,
          status: 'in_progress',
          teacher_id: event.teacher_id || event.created_by,
          started_at: new Date().toISOString()
        })
      } else {
        updateProgressIds.push(current.id)
      }
    }

    // Fire bulk writes in parallel
    const writePromises = []
    
    if (newAssignments.length > 0) {
      writePromises.push(adminClient.from('teacher_assignments').insert(newAssignments))
    }
    if (updateAssignments.length > 0) {
      writePromises.push(
        adminClient.from('teacher_assignments').update({ is_active: true }).in('id', updateAssignments)
      )
    }
    if (newProgresses.length > 0) {
      writePromises.push(adminClient.from('learner_progress').insert(newProgresses))
    }
    if (updateProgressIds.length > 0) {
      writePromises.push(
        adminClient.from('learner_progress').update({ teacher_id: event.teacher_id || event.created_by }).in('id', updateProgressIds)
      )
    }

    if (writePromises.length > 0) {
      await Promise.all(writePromises)
    }

    revalidatePath(`/admin/events/${eventId}`)
    revalidatePath(`/teacher/events/${eventId}`)

    return { success: true, data: undefined }
  } catch (err: any) {
    console.error('[addLearnersToEvent]', err)
    return { success: false, error: err?.message || 'Failed to manually add learners to event' }
  }
}
