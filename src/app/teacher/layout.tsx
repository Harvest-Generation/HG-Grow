import { requireAdmin } from '@/lib/auth/authorization'
import { redirect } from 'next/navigation'
import { createServerClient as createClient } from '@/lib/supabase/server'
import { AppLayout } from '@/components/layout/app-layout'

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAdmin()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: profile } = await supabase
    .from('users')
    .select('role, full_name, email, avatar_url')
    .eq('id', user.id)
    .single()

  if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin')) {
    if (profile?.role === 'super_admin') redirect('/admin')
    redirect('/learner')
  }

  return (
    <AppLayout user={{ ...profile, role: profile.role as import('@/lib/types/app.types').UserRole, email: profile.email || user.email! }}>
      {children}
    </AppLayout>
  )
}
