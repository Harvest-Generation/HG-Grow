import { loadAppShell } from '@/lib/auth/shell'
import { AppLayout } from '@/components/layout/app-layout'

export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const shell = await loadAppShell()
  return <AppLayout user={shell.user} permissions={shell.permissions}>{children}</AppLayout>
}
