import { requireAdmin } from '@/lib/auth/authorization'
import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { AppLayout } from '@/components/layout/app-layout'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAdmin()
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  // Fetch the user role from public.users
  const { data: profile } = await supabase
    .from('users')
    .select('role, full_name, email, avatar_url')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'super_admin'].includes(profile.role)) {
    // If not admin, redirect to their respective dashboard or learner
    if (profile?.role === 'admin') redirect('/teacher')
    redirect('/learner')
  }

  return (
    <AppLayout user={{ ...profile, role: profile.role as import('@/lib/types/app.types').UserRole, email: profile.email || user.email! }}>
      {children}
    </AppLayout>
  )
}
