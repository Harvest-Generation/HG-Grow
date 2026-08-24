import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendReminderEmail } from '@/lib/email/brevo'
import { timingSafeEqual } from 'crypto'
import { randomUUID } from 'crypto'

type ReminderClaim = {
  delivery_id: string
  learner_progress_id: string
  learner_id: string
  learner_email: string
  learner_name: string
  module_id: string
  module_title: string
  reminder_key: string
}

type ReminderRpc = {
  (
    fn: 'claim_due_module_reminders',
    args: { batch_limit: number; claim_token: string }
  ): Promise<{ data: ReminderClaim[] | null; error: { message: string } | null }>
  (
    fn: 'mark_reminder_sent',
    args: { delivery_id: string }
  ): Promise<{ data: null; error: { message: string } | null }>
  (
    fn: 'mark_reminder_failed',
    args: { delivery_id: string; failure_message: string }
  ): Promise<{ data: null; error: { message: string } | null }>
}

function isExpectedBearerToken(authHeader: string | null, secret: string) {
  const expected = `Bearer ${secret}`
  if (!authHeader) return false

  const actualBuffer = Buffer.from(authHeader)
  const expectedBuffer = Buffer.from(expected)
  return (
    actualBuffer.length === expectedBuffer.length &&
    timingSafeEqual(actualBuffer, expectedBuffer)
  )
}

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET

    if (!cronSecret) {
      console.error('[cron/reminders] CRON_SECRET is not configured')
      return NextResponse.json({ error: 'Cron is not configured' }, { status: 503 })
    }

    if (!isExpectedBearerToken(authHeader, cronSecret)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const adminClient = createAdminClient()
    const rpc = adminClient.rpc as unknown as ReminderRpc
    const claimToken = randomUUID()
    const { data: reminders, error } = await rpc('claim_due_module_reminders', {
      batch_limit: 100,
      claim_token: claimToken,
    })

    if (error) {
      throw error
    }

    let remindersSent = 0

    for (const reminder of reminders || []) {
      try {
        await sendReminderEmail(
          reminder.learner_email,
          reminder.learner_name || 'Learner',
          reminder.module_title
        )

        const { error: sentError } = await rpc('mark_reminder_sent', {
          delivery_id: reminder.delivery_id,
        })
        if (sentError) throw sentError

        // Cron jobs have no user session, so write through the already
        // authorized service client. This is best-effort analytics after the
        // required delivery state has committed.
        const { error: logError } = await adminClient.from('activity_logs').insert({
          user_id: reminder.learner_id,
          event: 'module_updated',
          entity_type: 'modules',
          entity_id: reminder.module_id,
          metadata: {
            action: 'reminder_sent',
            method: 'email',
            reminder_key: reminder.reminder_key,
          },
        })
        if (logError) console.error('[cron/reminders] Failed to log reminder activity', logError)

        remindersSent++
      } catch (emailErr) {
        console.error(`[cron/reminders] Failed to send email to ${reminder.learner_email}`, emailErr)
        const { error: failedError } = await rpc('mark_reminder_failed', {
          delivery_id: reminder.delivery_id,
          failure_message: emailErr instanceof Error ? emailErr.message : 'Unknown email failure',
        })
        if (failedError) {
          console.error('[cron/reminders] Failed to record reminder failure', failedError)
        }
      }
    }

    return NextResponse.json({ success: true, remindersSent })
  } catch (error) {
    console.error('[cron/reminders] Error running reminders cron:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
