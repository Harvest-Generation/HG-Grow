import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/auth/roles'
import { loadAppShell } from '@/lib/auth/shell'
import { AppLayout } from '@/components/layout/app-layout'

// Admin area: Admins and Super Admins only. Each page re-checks its own permission.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const shell = await loadAppShell()
  if (!isAdmin(shell.user.role)) redirect('/learner')
  return <AppLayout user={shell.user} permissions={shell.permissions}>{children}</AppLayout>
}
