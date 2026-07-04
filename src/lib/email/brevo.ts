import type { ActionResult } from '@/lib/types/app.types'

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email'

interface BrevoPayload {
  sender: { name: string; email: string }
  to: Array<{ email: string; name?: string }>
  subject: string
  htmlContent: string
  attachment?: Array<{ content: string; name: string }>
}

async function sendBrevoEmail(payload: BrevoPayload): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    throw new Error('BREVO_API_KEY is not configured')
  }

  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const errorData = await response.text()
    throw new Error(`Brevo API error (${response.status}): ${errorData}`)
  }
}

export async function sendStudyNoteEmail(
  to: string,
  learnerName: string,
  moduleTitle: string,
  pdfBase64: string,
  fileName: string
): Promise<void> {
  try {
    const payload: BrevoPayload = {
      sender: { name: 'Harvest Generation', email: 'notes@harvestgeneration.church' },
      to: [{ email: to, name: learnerName }],
      subject: `Your Study Notes: ${moduleTitle}`,
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Hi ${learnerName},</h2>
          <p>Here are your study notes for <strong>${moduleTitle}</strong>.</p>
          <p>The PDF is attached directly to this email for your convenience.</p>
          <br/>
          <p>Blessings,<br/>The Harvest Generation Team</p>
        </div>
      `,
      attachment: [
        {
          name: fileName,
          content: pdfBase64,
        },
      ],
    }

    await sendBrevoEmail(payload)
  } catch (err) {
    console.error('[brevo]', err)
    throw err
  }
}

export async function sendWelcomeEmail(to: string, learnerName: string): Promise<void> {
  try {
    const payload: BrevoPayload = {
      sender: { name: 'Harvest Generation', email: 'hello@harvestgeneration.church' },
      to: [{ email: to, name: learnerName }],
      subject: 'Welcome to Harvest Generation',
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome, ${learnerName}!</h2>
          <p>We are so excited to have you join us for this discipleship journey.</p>
          <p>Your teacher will be assigning you study modules soon.</p>
          <br/>
          <p>Blessings,<br/>The Harvest Generation Team</p>
        </div>
      `,
    }

    await sendBrevoEmail(payload)
  } catch (err) {
    console.error('[brevo]', err)
    throw err
  }
}

export async function sendReminderEmail(to: string, learnerName: string, moduleTitle: string): Promise<void> {
  try {
    const payload: BrevoPayload = {
      sender: { name: 'Harvest Generation', email: 'hello@harvestgeneration.church' },
      to: [{ email: to, name: learnerName }],
      subject: `Reminder: You have pending study notes for ${moduleTitle}`,
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Hi ${learnerName},</h2>
          <p>Just a gentle reminder that you are currently studying <strong>${moduleTitle}</strong>.</p>
          <p>We noticed you haven't had any recent activity. Take some time this week to review your notes!</p>
          <br/>
          <p>Blessings,<br/>The Harvest Generation Team</p>
        </div>
      `,
    }

    await sendBrevoEmail(payload)
  } catch (err) {
    console.error('[brevo]', err)
    throw err
  }
}
