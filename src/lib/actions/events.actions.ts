'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { ActionResult } from '@/lib/types/app.types'

export async function createEvent(moduleId: string, name: string): Promise<ActionResult<{ eventId: string }>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated' }

    // Check if admin or teacher
    const { data: caller } = await supabase.from('users').select('role').eq('id', user.id).single()
    if (!caller || (caller.role !== 'admin' && caller.role !== 'teacher')) {
      return { success: false, error: 'Unauthorized to create events' }
    }

    const { data: event, error } = await supabase
      .from('events')
      .insert({
        name,
        module_id: moduleId,
        created_by: user.id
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

export async function enrollInEvent(eventId: string): Promise<ActionResult<{ moduleId: string }>> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Unauthenticated. Please log in.' }

    // 1. Fetch Event Details
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('id, name, module_id, created_by')
      .eq('id', eventId)
      .single()

    if (eventError || !event) return { success: false, error: 'Event not found or invalid' }

    // Use admin client for upserts/cross-user updates to bypass RLS restrictions if necessary
    // or just rely on RLS if policies permit. The policy allows learners to insert their own attendance.
    
    // 2. Add to event_attendances
    const { error: attendanceError } = await supabase
      .from('event_attendances')
      .upsert({
        event_id: event.id,
        learner_id: user.id
      }, { onConflict: 'event_id, learner_id' })

    if (attendanceError) {
      console.error('[enrollInEvent] attendanceError', attendanceError)
      // Keep going, they might already be enrolled.
    }

    // Use admin client for the rest to ensure it goes through
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const adminClient = createAdminClient()

    // 3. Update learner cohort
    await adminClient
      .from('learner_profiles')
      .upsert({
        user_id: user.id,
        cohort_label: event.name
      }, { onConflict: 'user_id' })

    // 4. Auto-assign teacher if unassigned
    const { data: currentAssignment } = await adminClient
      .from('teacher_assignments')
      .select('id')
      .eq('learner_id', user.id)
      .eq('is_active', true)
      .maybeSingle()

    if (!currentAssignment) {
      await adminClient
        .from('teacher_assignments')
        .insert({
          teacher_id: event.created_by,
          learner_id: user.id,
          is_active: true
        })
    }

    // 5. Create learner_progress for this module if it doesn't exist
    const { data: currentProgress } = await adminClient
      .from('learner_progress')
      .select('id')
      .eq('learner_id', user.id)
      .eq('module_id', event.module_id)
      .maybeSingle()

    if (!currentProgress) {
      await adminClient
        .from('learner_progress')
        .insert({
          learner_id: user.id,
          module_id: event.module_id,
          status: 'in_progress',
          started_at: new Date().toISOString()
        })
    }

    revalidatePath('/learner/modules')
    revalidatePath('/learner')

    return { success: true, data: { moduleId: event.module_id } }
  } catch (err: any) {
    console.error('[enrollInEvent]', err)
    return { success: false, error: 'Failed to enroll in event' }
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
      .select('*, modules(title), users(full_name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })

    if (caller.role === 'teacher') {
      query = query.eq('created_by', user.id)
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
    
    // Get event basic details
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('*, modules(title)')
      .eq('id', eventId)
      .single()

    if (eventError || !event) return null

    // Get attendances
    const { data: attendances, error: attError } = await supabase
      .from('event_attendances')
      .select('joined_at, users(id, full_name, email)')
      .eq('event_id', eventId)
      .order('joined_at', { ascending: false })

    if (attError) throw attError

    return {
      ...event,
      attendances: attendances || []
    }
  } catch (err) {
    console.error('[getEventDetails]', err)
    return null
  }
}
