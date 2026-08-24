import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendReminderEmail } from '@/lib/email/brevo'
import { timingSafeEqual } from 'crypto'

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

    // 1. Fetch all learners with in_progress modules that have reminder_days set
    const { data: progressList, error } = await adminClient
      .from('learner_progress')
      .select(`
        id, learner_id, created_at, started_at, last_reminded_at, status,
        users!learner_progress_learner_id_fkey(email, full_name),
        modules!inner(id, title, reminder_days)
      `)
      .eq('status', 'in_progress')
      .not('modules.reminder_days', 'is', null)

    if (error) {
      throw error
    }

    let remindersSent = 0
    const now = new Date()

    for (const progress of progressList || []) {
      const module = progress.modules as any
      const user = progress.users as any
      if (!module || !user?.email || !module.reminder_days) continue

      const startedAt = new Date(progress.started_at ?? progress.created_at)
      const lastReminded = progress.last_reminded_at ? new Date(progress.last_reminded_at) : null
      
      const daysSinceStart = Math.max(
        0,
        Math.floor((now.getTime() - startedAt.getTime()) / (1000 * 60 * 60 * 24))
      )
      
      // If overdue
      if (daysSinceStart >= module.reminder_days) {
        // Only send if we haven't reminded them in the last `reminder_days`
        let shouldRemind = true
        if (lastReminded) {
          const daysSinceReminder = Math.floor((now.getTime() - lastReminded.getTime()) / (1000 * 60 * 60 * 24))
          if (daysSinceReminder < module.reminder_days) {
            shouldRemind = false
          }
        }

        if (shouldRemind) {
          try {
            await sendReminderEmail(
              user.email,
              user.full_name || 'Learner',
              module.title
            )

            // Update last_reminded_at
            const { error: reminderUpdateError } = await adminClient
              .from('learner_progress')
              .update({ last_reminded_at: now.toISOString() })
              .eq('id', progress.id)
            if (reminderUpdateError) throw reminderUpdateError

            // Cron jobs have no user session, so write through the already
            // authorized service client rather than the cookie-based logger.
            const { error: logError } = await adminClient.from('activity_logs').insert({
              user_id: progress.learner_id,
              event: 'module_updated',
              entity_type: 'modules',
              entity_id: module.id,
              metadata: { action: 'reminder_sent', method: 'email' },
            })
            if (logError) throw logError

            remindersSent++
          } catch (emailErr) {
            console.error(`[cron/reminders] Failed to send email to ${user.email}`, emailErr)
          }
        }
      }
    }

    return NextResponse.json({ success: true, remindersSent })
  } catch (error) {
    console.error('[cron/reminders] Error running reminders cron:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
