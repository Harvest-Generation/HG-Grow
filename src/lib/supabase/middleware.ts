import { roleHome } from '@/lib/auth/roles'
import { safeReturnTo } from '@/lib/auth/return-to'
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
      cookieOptions: {
        maxAge: 60 * 60 * 24, // 24 hours
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isAuthPage =
    request.nextUrl.pathname.startsWith('/login') ||
    request.nextUrl.pathname.startsWith('/register') ||
    request.nextUrl.pathname.startsWith('/reset-password') ||
    request.nextUrl.pathname.startsWith('/admin/login') ||
    (request.nextUrl.pathname.startsWith('/auth') && !request.nextUrl.pathname.startsWith('/auth/callback'))
  const isPublicPage = request.nextUrl.pathname === '/'
  const isCallbackPage = request.nextUrl.pathname.startsWith('/auth/callback')
  const isApiRoute = request.nextUrl.pathname.startsWith('/api/')
  
  if (!user && !isAuthPage && !isPublicPage && !isCallbackPage) {
    // no user, potentially respond by redirecting the user to the login page
    const url = request.nextUrl.clone()
    const returnTo = request.nextUrl.pathname + request.nextUrl.search
    url.pathname = '/login'
    url.searchParams.set('returnTo', returnTo)
    return NextResponse.redirect(url)
  }
  
  if (user) {
    // Role-based path enforcement
    const { data: profile } = await supabase
      .from('users')
      .select('role, is_active, deleted_at')
      .eq('id', user.id)
      .single()

    const role = profile?.role || 'user'

    if (!profile?.is_active || profile.deleted_at) {
      await supabase.auth.signOut()

      if (isApiRoute) {
        return NextResponse.json({ error: 'Account is inactive' }, { status: 403 })
      }

      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'inactive')
      return NextResponse.redirect(url)
    }

    if (isAuthPage) {
       // Redirect authenticated users away from auth pages, honouring a safe
       // returnTo (e.g. /check-in/<token>). Auth paths are never a destination,
       // so this cannot loop.
       const destination = safeReturnTo(request.nextUrl.searchParams.get('returnTo')) ?? roleHome(role)
       return NextResponse.redirect(new URL(destination, request.url))
    }


    const isAdminPath = request.nextUrl.pathname.startsWith('/admin')
    const isTeacherPath = request.nextUrl.pathname.startsWith('/teacher')

    if (isAdminPath && role !== 'super_admin' && role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }

    if (isTeacherPath && role !== 'super_admin' && role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
