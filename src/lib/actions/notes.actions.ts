'use server'

import { createServerClient } from '@/lib/supabase/server'
import { sendStudyNoteEmail } from '@/lib/email/brevo'
import { logEvent } from './activity.actions'
import type { ActionResult } from '@/lib/types/app.types'

export async function distributeNoteToLearner(learnerId: string, moduleId: string): Promise<ActionResult<void>> {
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

    // 2. Fetch learner email + full name
    const { data: learner } = await supabase
      .from('users')
      .select('email, full_name')
      .eq('id', learnerId)
      .single()

    if (!learner?.email) return { success: false, error: 'Learner email not found' }

    // 3. Fetch current module PDF where is_current = true
    const { data: moduleData } = await supabase
      .from('modules')
      .select('title, module_versions(id, storage_path, file_name, is_current)')
      .eq('id', moduleId)
      .single()

    if (!moduleData) return { success: false, error: 'Module not found' }

    const currentVersion = moduleData.module_versions?.find((v: any) => v.is_current)
    if (!currentVersion) return { success: false, error: 'No active PDF version found' }

    // 4. Generate signed URL for PDF
    const { data: urlData, error: urlError } = await supabase.storage
      .from('study-notes')
      .createSignedUrl(currentVersion.storage_path, 3600)

    if (urlError || !urlData) {
      console.error('[distributeNoteToLearner] Failed to generate signed url:', urlError)
      return { success: false, error: 'Failed to access PDF file' }
    }

    // 5. Fetch PDF via signed URL and convert to base64
    const pdfResponse = await fetch(urlData.signedUrl)
    if (!pdfResponse.ok) {
      console.error(`[distributeNoteToLearner] Failed to fetch PDF from storage: ${pdfResponse.statusText}`)
      return { success: false, error: 'Failed to retrieve PDF content' }
    }
    const arrayBuffer = await pdfResponse.arrayBuffer()
    const pdfBase64 = Buffer.from(arrayBuffer).toString('base64')

    // 6. Call sendStudyNoteEmail from Brevo wrapper
    await sendStudyNoteEmail(
      learner.email,
      learner.full_name || 'Student',
      moduleData.title,
      pdfBase64,
      currentVersion.file_name || `${moduleData.title.replace(/\s+/g, '-')}.pdf`
    )

    // 7. Log activity
    await logEvent(
      learnerId, // User receiving/downloading the note
      'pdf_downloaded',
      'module_versions',
      currentVersion.id,
      { distributed_by: session.user.id, module_id: moduleId }
    )

    // 8. Return success
    return { success: true, data: undefined }
  } catch (err) {
    console.error('[distributeNoteToLearner]', err)
    return { success: false, error: 'Failed to distribute study note' }
  }
}
