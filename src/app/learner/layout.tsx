import { requireActiveUser } from '@/lib/auth/authorization'
import { redirect } from 'next/navigation'
import { createServerClient as createClient } from '@/lib/supabase/server'
import { AppLayout } from '@/components/layout/app-layout'

export default async function LearnerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireActiveUser()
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

  let userProfile = profile;

  // If the profile hasn't been created yet (e.g. trigger delay), default to learner
  if (!userProfile) {
    userProfile = {
      role: 'user',
      full_name: user.user_metadata?.full_name || 'Learner',
      email: user.email!,
      avatar_url: null
    }
  }

  return (
    <AppLayout user={{ ...userProfile, role: userProfile.role as import('@/lib/types/app.types').UserRole, email: userProfile.email || user.email! }}>
      {children}
    </AppLayout>
  )
}
