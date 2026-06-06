'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActivityEvent } from '@/lib/types/app.types'

export async function logEvent(
  userId: string,
  event: ActivityEvent,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, any>
) {
  try {
    const supabase = await createServerClient()
    const { error } = await supabase.from('activity_logs').insert({
      user_id: userId,
      event,
      entity_type: entityType || null,
      entity_id: entityId || null,
      metadata: metadata || {}
    })
    
    if (error) {
      console.error('[logEvent] Failed to log activity:', error)
    }
  } catch (error) {
    console.error('[logEvent] Exception logging activity:', error)
  }
}
