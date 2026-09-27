import { roleHome } from '@/lib/auth/roles'
import { safeReturnTo } from '@/lib/auth/return-to'
import { createServerClient } from '@/lib/supabase/server'
import { logEvent } from '@/lib/actions/activity.actions'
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
        .select('role, full_name')
        .eq('id', data.session.user.id)
        .single()
        
      const role = userRow?.role ?? 'user'
      const needsName = !userRow?.full_name || userRow.full_name.trim() === ''

      await logEvent(data.session.user.id, 'user_login', 'users', data.session.user.id, {
        method: 'magic_link',
      })
      
      const returnTo = safeReturnTo(searchParams.get('returnTo'))

      if (needsName) {
        return NextResponse.redirect(`${origin}/login?view=name&returnTo=${encodeURIComponent(returnTo || roleHome(role))}`)
      }

      if (returnTo) {
        return NextResponse.redirect(`${origin}${returnTo}`)
      }
      
      return NextResponse.redirect(`${origin}${roleHome(role)}`)
    }
  }

  // return the user to an error page or login with an error
  return NextResponse.redirect(`${origin}/login?error=Could not authenticate`)
}
