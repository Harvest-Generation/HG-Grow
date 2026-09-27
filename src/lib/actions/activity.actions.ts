'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActivityEvent } from '@/lib/types/app.types'

type LogActivityRpc = (
  fn: 'log_activity_for_user',
  args: {
    target_user_id: string
    activity: ActivityEvent
    target_entity_type: string | null
    target_entity_id: string | null
    activity_metadata: Record<string, unknown>
  }
) => Promise<{ data: string | null; error: { message: string } | null }>

export async function logEvent(
  userId: string,
  event: ActivityEvent,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, any>
) {
  try {
    const supabase = await createServerClient()
    const rpc = supabase.rpc.bind(supabase) as unknown as LogActivityRpc
    const { error } = await rpc('log_activity_for_user', {
      target_user_id: userId,
      activity: event,
      target_entity_type: entityType || null,
      target_entity_id: entityId || null,
      activity_metadata: metadata || {}
    })
    
    if (error) {
      console.error('[logEvent] Failed to log activity:', error)
    }
  } catch (error) {
    console.error('[logEvent] Exception logging activity:', error)
  }
}
