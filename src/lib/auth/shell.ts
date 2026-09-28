import 'server-only'
import { getGrantedPermissions, requireActiveUser } from '@/lib/auth/authorization'

/** Data every signed-in layout needs: who is signed in and their granted permissions (for navigation). */
export async function loadAppShell() {
  const { supabase, user } = await requireActiveUser()
  const [{ data: profile }, permissions] = await Promise.all([
    supabase.from('users').select('avatar_url').eq('id', user.id).maybeSingle(),
    getGrantedPermissions(supabase, user),
  ])
  return {
    user: { email: user.email, role: user.role, full_name: user.fullName, avatar_url: profile?.avatar_url ?? null },
    permissions,
  }
}
