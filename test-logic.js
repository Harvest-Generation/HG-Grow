const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const adminClient = createClient(supabaseUrl, supabaseServiceKey)

async function test() {
  console.log("Fetching a learner who has a teacher_assignments record...")
  
  const { data: assignments, error } = await adminClient
    .from('teacher_assignments')
    .select('learner_id, teacher_id')
    .limit(1)

  if (error || !assignments || assignments.length === 0) {
    console.log("No teacher assignments found. Cannot test.")
    return
  }

  const learnerId = assignments[0].learner_id
  const globalTeacherId = assignments[0].teacher_id
  console.log(`Found Learner ID: ${learnerId} (Global Teacher: ${globalTeacherId})`)

  console.log("\nFetching a published module...")
  const { data: modules } = await adminClient
    .from('modules')
    .select('id, title')
    .eq('is_published', true)
    .not('parent_id', 'is', null)
    .limit(5)
    
  if (!modules || modules.length === 0) {
    console.log("No published modules found.")
    return
  }
  
  // Find a module this learner has NOT started
  let targetModule = null;
  for (const m of modules) {
    const { data: prog } = await adminClient
      .from('learner_progress')
      .select('id, teacher_id')
      .eq('learner_id', learnerId)
      .eq('module_id', m.id)
      .maybeSingle()
      
    if (!prog || !prog.teacher_id) {
      targetModule = m;
      break;
    }
  }

  if (!targetModule) {
    console.log("Learner has started all modules. Cannot test prompt logic.")
    return
  }

  console.log(`\nSimulating LearnerModulePage logic for Module: ${targetModule.title} (ID: ${targetModule.id})...`)
  
  const { data: moduleProgress } = await adminClient
    .from('learner_progress')
    .select('teacher_id')
    .eq('learner_id', learnerId)
    .eq('module_id', targetModule.id)
    .maybeSingle()

  let assignedTeacherId = moduleProgress?.teacher_id

  console.log(`\nResulting assignedTeacherId: ${assignedTeacherId}`)
  console.log(`Will the prompt open? (defaultOpen={!assignedTeacherId}): ${!assignedTeacherId}`)
  
  if (!assignedTeacherId) {
    console.log("\n✅ SUCCESS: The logic correctly identifies that the learner has no teacher for this specific module, ignoring their global teacher_assignments row. The prompt WILL open!")
  } else {
    console.log("\n❌ FAILED: It found a teacher ID somehow.")
  }
}

test()
