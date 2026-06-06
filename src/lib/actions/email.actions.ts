'use server'

import { createServerClient } from '@/lib/supabase/server'
import { sendStudyNoteEmail } from '@/lib/email/brevo'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'

export async function sendModuleEmail(learnerId: string, moduleId: string): Promise<ActionResult<void>> {
  try {
    // 1. Authenticate + authorize (admin or teacher only)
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

    // 2. Fetch learner email and name
    const { data: learner, error: userError } = await supabase
      .from('users')
      .select('email, full_name')
      .eq('id', learnerId)
      .single()

    if (userError || !learner?.email) {
      return { success: false, error: 'Learner email not found' }
    }

    // 3. Fetch module and find the active PDF
    const { data: moduleData, error: moduleError } = await supabase
      .from('modules')
      .select('title, module_versions(storage_path, file_name, is_current, id)')
      .eq('id', moduleId)
      .is('deleted_at', null)
      .single()

    if (moduleError || !moduleData) {
      return { success: false, error: 'Module not found' }
    }

    const currentVersion = moduleData.module_versions?.find((v: { is_current: boolean }) => v.is_current)
    if (!currentVersion) {
      return { success: false, error: 'No PDF attached to this module' }
    }

    // 4. Generate signed URL (valid for 1 hour; email recipient clicks through to download)
    const { data: urlData, error: urlError } = await supabase.storage
      .from('study-notes')
      .createSignedUrl(currentVersion.storage_path, 3600)

    if (urlError || !urlData) {
      console.error('[sendModuleEmail] Failed to generate signed URL:', urlError)
      return { success: false, error: 'Failed to access PDF file' }
    }

    // 5. Fetch PDF and send via Brevo wrapper
    const pdfResponse = await fetch(urlData.signedUrl)
    if (!pdfResponse.ok) {
      console.error(`[sendModuleEmail] Failed to fetch PDF: ${pdfResponse.statusText}`)
      return { success: false, error: 'Failed to retrieve PDF content' }
    }
    const arrayBuffer = await pdfResponse.arrayBuffer()
    const pdfBase64 = Buffer.from(arrayBuffer).toString('base64')

    await sendStudyNoteEmail(
      learner.email,
      learner.full_name || 'Student',
      moduleData.title,
      pdfBase64,
      currentVersion.file_name || `${moduleData.title.replace(/\s+/g, '-')}.pdf`
    )

    // 6. Log activity
    await logEvent(learnerId, 'pdf_downloaded', 'module_versions', currentVersion.id, {
      distributed_by: session.user.id,
      module_id: moduleId,
      method: 'email',
    })

    return { success: true, data: undefined }
  } catch (err) {
    console.error('[sendModuleEmail]', err)
    return { success: false, error: 'Failed to send module email. Please try again.' }
  }
}
