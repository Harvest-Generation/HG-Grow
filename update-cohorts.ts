import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function run() {
  console.log('Fetching events...')
  const { data: events, error: eErr } = await supabase.from('events').select('id, name, module_id')
  if (eErr) {
    console.error(eErr)
    return
  }

  for (const event of events) {
    console.log(`Processing event: ${event.name}`)
    
    // Get attendances for this event
    const { data: attendances, error: aErr } = await supabase
      .from('event_attendances')
      .select('learner_id')
      .eq('event_id', event.id)

    if (aErr) {
      console.error(aErr)
      continue
    }

    const learnerIds = attendances.map((a: any) => a.learner_id)
    if (learnerIds.length === 0) continue

    // Update learner_progress for these learners and this module
    const { error: pErr } = await supabase
      .from('learner_progress')
      .update({ cohort_label: event.name })
      .eq('module_id', event.module_id)
      .in('learner_id', learnerIds)

    if (pErr) {
      console.error(`Error updating progress for event ${event.name}:`, pErr)
    } else {
      console.log(`Updated cohort_label for ${learnerIds.length} learners to ${event.name}`)
    }
  }
  
  console.log('Done.')
}

run()
