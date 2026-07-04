import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createServerClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    
    if (!error && data?.session) {
      // Fetch role from users table to redirect correctly
      const { data: userRow } = await supabase
        .from('users')
        .select('role')
        .eq('id', data.session.user.id)
        .single()
        
      const role = userRow?.role ?? 'learner'
      
      const returnTo = searchParams.get('returnTo')
      if (returnTo) {
        return NextResponse.redirect(`${origin}${returnTo}`)
      }
      
      return NextResponse.redirect(`${origin}/${role}`)
    }
  }

  // return the user to an error page or login with an error
  return NextResponse.redirect(`${origin}/login?error=Could not authenticate`)
}
