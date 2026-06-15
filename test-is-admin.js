require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

async function test() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  // Login as admin
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
    email: 'admin@example.com', // I need a real admin email, wait I can just check the DB for an admin email
    password: 'password123' // I don't know the password
  });
}
test();
