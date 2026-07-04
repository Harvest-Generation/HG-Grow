import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendReminderEmail } from '@/lib/email/brevo'
import { logEvent } from '@/lib/actions/activity.actions'

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    // A simple bearer token check to ensure only the cron can trigger this
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const adminClient = createAdminClient()

    // 1. Fetch all learners with in_progress modules that have reminder_days set
    const { data: progressList, error } = await adminClient
      .from('learner_progress')
      .select(`
        id, learner_id, updated_at, last_reminded_at, status,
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

      const lastUpdated = new Date(progress.updated_at)
      const lastReminded = progress.last_reminded_at ? new Date(progress.last_reminded_at) : null
      
      const daysSinceActivity = Math.floor((now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24))
      
      // If overdue
      if (daysSinceActivity >= module.reminder_days) {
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
            await adminClient
              .from('learner_progress')
              .update({ last_reminded_at: now.toISOString() })
              .eq('id', progress.id)

            // Log activity as system
            await logEvent(progress.learner_id, 'module_updated', 'modules', module.id, {
              action: 'reminder_sent',
              method: 'email',
            })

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
