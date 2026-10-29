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
    <div className="mx-auto max-w-7xl space-y-10 pb-12">
      <div className="flex flex-col justify-between gap-4 border-b pb-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-800 md:text-4xl">
            User Management
          </h1>
          <p className="mt-2 text-slate-500">
            Create and manage Learners, Admins, and Super Admins.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          <ImportUsersDialog canManageAdmins={actor.role === 'super_admin'} />
          <CreateUserDialog canManageAdmins={actor.role === 'super_admin'} />
        </div>
      </div>

      <UserManagementTable initialUsers={users as any[]} canManageAdmins={actor.role === 'super_admin'} />
    </div>
  )
}
