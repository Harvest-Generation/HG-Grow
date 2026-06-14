'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logEvent } from './activity.actions'
import { markModuleInProgress } from './progress.actions'
import { sendWhatsAppMessageDirect } from '@/lib/whatsapp/client'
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

export async function requestWhatsAppStudyNote(moduleId: string, moduleTitle: string, providedPhone?: string, teacherName?: string): Promise<ActionResult> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    // 1. Fetch User & Opt-in Status first to get the phone number
    const { data: userProfile, error: userError } = await supabase
      .from('users')
      .select('full_name, phone, learner_profiles!inner(whatsapp_opt_in)')
      .eq('id', session.user.id)
      .single()

    if (userError || !userProfile) throw new Error('User not found')
    
    // @ts-ignore - Supabase type for inner join
    const optIn = userProfile.learner_profiles?.[0]?.whatsapp_opt_in || userProfile.learner_profiles?.whatsapp_opt_in
    if (!optIn) {
      return { success: false, error: 'You have not opted in to receive WhatsApp messages.' }
    }

    // Parse and sanitize the Malaysian phone number
    let parsedPhone = providedPhone ? providedPhone.replace(/\D/g, '') : null
    if (parsedPhone && parsedPhone.startsWith('0')) {
      parsedPhone = '6' + parsedPhone
    }

    // Update the phone if they provided it via the prompt
    if (parsedPhone && parsedPhone !== userProfile.phone) {
      const { error: updateError } = await supabase
        .from('users')
        .update({ phone: parsedPhone })
        .eq('id', session.user.id)
      
      if (updateError) throw updateError
      userProfile.phone = parsedPhone
    }

    if (!userProfile.phone) {
      return { success: false, error: 'Please provide a valid phone number to receive notes via WhatsApp.' }
    }

    // Save the teacher name if provided
    if (teacherName) {
      const { error: profileError } = await supabase
        .from('learner_profiles')
        .update({ assigned_teacher_name: teacherName })
        .eq('user_id', session.user.id)
      
      if (profileError) console.error('[Update Teacher]', profileError)
    }

    // 2. Enforce 5-Minute Rate Limit strictly on the PHONE NUMBER
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    const { data: recentLogs } = await supabase
      .from('whatsapp_logs')
      .select('id, created_at')
      .eq('phone_number', userProfile.phone)
      .gte('created_at', fiveMinutesAgo)
      .limit(1)

    // Rate limit hit if ANY message was sent to this phone in the last 5 minutes
    if (recentLogs && recentLogs.length > 0) {
      return { success: false, error: 'Please wait 5 minutes between requests to prevent system spam.' }
    }

    const firstName = userProfile.full_name?.split(' ')[0] || 'Learner'

    // 3. Pre-insert the log as 'pending' to immediately block concurrent requests (Race Condition Protection)
    const { data: logData, error: logError } = await supabase
      .from('whatsapp_logs')
      .insert({
        recipient_id: session.user.id,
        template_name: 'shepherd_study_note',
        phone_number: userProfile.phone,
        status: 'pending',
        payload: { module_id: moduleId, module_title: moduleTitle, teacher_name: teacherName } as any,
      })
      .select('id')
      .single()

    if (logError) throw logError

    // 4. Send via WhatsApp API
    try {
      const waResponse = await sendWhatsAppMessageDirect(
        userProfile.phone, 
        'shepherd_study_note', 
        { first_name: firstName, module_title: moduleTitle }
      )

      // Update log to sent
      await supabase.from('whatsapp_logs').update({ 
        status: 'sent', 
        wa_message_id: waResponse.wa_message_id 
      }).eq('id', logData.id)

    } catch (apiError) {
      // Update log to failed, but KEEP IT in the database so rate limiting still applies to failures
      console.error('[WhatsApp API Failure]', apiError)
      await supabase.from('whatsapp_logs').update({ status: 'failed' }).eq('id', logData.id)
      return { success: false, error: 'WhatsApp delivery failed. Please check your phone number or try again later.' }
    }

    // 5. Update Learner Progress
    await markModuleInProgress(moduleId)

    // 6. Log Activity
    await logEvent(session.user.id, 'pdf_downloaded', 'whatsapp_logs', logData.id, {
      delivery_method: 'whatsapp',
      module_id: moduleId,
      module_title: moduleTitle,
      teacher_name: teacherName
    })

    revalidatePath('/learner')
    revalidatePath('/learner/modules')
    revalidatePath(`/learner/modules/${moduleId}`)

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[requestWhatsAppStudyNote]', err)
    return { success: false, error: 'Failed to request study notes via WhatsApp. Please try again.' }
  }
}

