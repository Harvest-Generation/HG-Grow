import { requirePermission } from '@/lib/auth/authorization'
import { createServerClient } from '@/lib/supabase/server'
import { CreateUserDialog } from '@/components/admin/CreateUserDialog'
import { ImportUsersDialog } from '@/components/admin/ImportUsersDialog'
import { UserManagementTable } from '@/components/admin/UserManagementTable'

export default async function UsersPage() {
  const { user: actor } = await requirePermission('manage_users')

  const supabase = await createServerClient()
  const { data: users } = await supabase
    .from('users')
    .select(`
      id, email, full_name, role, is_active, created_at
    `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b pb-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight">
            User Management
          </h2>
          <p className="text-muted-foreground text-lg">
            Create and manage Learners, Admins, and Super Admins.
          </p>
        </div>
        <div className="w-full md:w-auto flex gap-2">
          <ImportUsersDialog canManageAdmins={actor.role === 'super_admin'} />
          <CreateUserDialog canManageAdmins={actor.role === 'super_admin'} />
        </div>
      </div>

      <UserManagementTable initialUsers={users as any[]} canManageAdmins={actor.role === 'super_admin'} />
    </div>
  )
}
