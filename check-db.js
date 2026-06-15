require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

async function test() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  const { data } = await supabase
    .from('modules')
    .select('id, title, module_order, parent_id')
    .is('deleted_at', null)
    .order('module_order', { ascending: true });

  console.log(JSON.stringify(data, null, 2));
}

test();
