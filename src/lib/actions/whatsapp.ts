'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'
import type { Json } from '@/lib/types/database.types'

export async function sendWhatsAppMessage(
  recipientId: string,
  templateName: string,
  phoneNumber: string,
  payload: Json = {}
): Promise<ActionResult<{ id: string }>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', session.user.id)
      .single()

    if (!caller || (caller.role !== 'admin' && caller.role !== 'teacher')) {
      return { success: false, error: 'Unauthorized' }
    }

    // Check opt-in before sending
    const { data: profile } = await supabase
      .from('learner_profiles')
      .select('whatsapp_opt_in')
      .eq('user_id', recipientId)
      .single()

    if (!profile?.whatsapp_opt_in) {
      return { success: false, error: 'Recipient has not opted in to WhatsApp messages' }
    }

    const { data, error } = await supabase
      .from('whatsapp_logs')
      .insert({
        recipient_id: recipientId,
        template_name: templateName,
        phone_number: phoneNumber,
        status: 'pending',
        payload,
      })
      .select('id')
      .single()

    if (error) throw error

    await logEvent(session.user.id, 'pdf_downloaded', 'whatsapp_logs', data.id, {
      recipient_id: recipientId,
      template_name: templateName,
    })

    revalidatePath('/admin/whatsapp')
    return { success: true, data: { id: data.id } }
  } catch (err) {
    console.error('[sendWhatsAppMessage]', err)
    return { success: false, error: 'Operation failed. Please try again.' }
  }
}

export async function triggerNoteDistribution(moduleId: string, moduleTitle: string): Promise<ActionResult<{ count: number }>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    // Get all opted-in learners
    const { data: learners, error: learnersError } = await supabase
      .from('users')
      .select('id, phone, learner_profiles!inner(whatsapp_opt_in)')
      .eq('role', 'learner')
      .eq('learner_profiles.whatsapp_opt_in', true)
      .is('deleted_at', null)

    if (learnersError) throw learnersError

    let sentCount = 0
    for (const learner of learners ?? []) {
      if (!learner.phone) continue

      // Log the intent to send (v1 just logs pending, real worker sends)
      await supabase.from('whatsapp_logs').insert({
        recipient_id: learner.id,
        template_name: 'shepherd_study_note',
        phone_number: learner.phone,
        status: 'pending',
        payload: { module_title: moduleTitle } as any,
      })
      sentCount++
    }

    await logEvent(session.user.id, 'module_updated', 'modules', moduleId, { 
      action: 'distribute_notes',
      recipient_count: sentCount 
    })

    return { success: true, data: { count: sentCount } }
  } catch (err) {
    console.error('[triggerNoteDistribution]', err)
    return { success: false, error: 'Failed to distribute notes' }
  }
}
