import { createServerClient as createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const challenge = searchParams.get('hub.challenge')
  return new NextResponse(challenge, { status: 200 })
}

export async function POST(request: Request) {
  const body = await request.json()
  const supabase = await createClient()

  if (body.object === 'whatsapp_business_account') {
    for (const entry of body.entry) {
      for (const change of entry.changes) {
        if (change.value.statuses) {
          for (const status of change.value.statuses) {
            await supabase
              .from('whatsapp_logs')
              .update({ status: status.status, delivered_at: new Date().toISOString() })
              .eq('wa_message_id', status.id)
          }
        }
      }
    }
  }

  return NextResponse.json({ success: true })
}
