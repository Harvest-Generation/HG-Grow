import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
async function run() {
  const { data, error } = await supabase.from('users').select('id, full_name').in('role', ['admin', 'super_admin']).eq('is_active', true)
  console.log(data, error)
}
run()
