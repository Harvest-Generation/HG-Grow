import { requirePermission } from '@/lib/auth/authorization'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CreateUserDialog } from '@/components/admin/CreateUserDialog'
import { ImportUsersDialog } from '@/components/admin/ImportUsersDialog'
import { UserManagementTable } from '@/components/admin/UserManagementTable'

export default async function UsersPage() {
  const { user: actor } = await requirePermission('manage_users')

  const supabase = await createServerClient()
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select(`
      id, email, full_name, role, is_active, deleted_at, removed_at, created_at
    `)
    .is('removed_at', null)
    .order('created_at', { ascending: false })
  if (usersError) throw usersError

  // An Auth account may exist before its owner verifies an OTP. Use Auth's
  // recorded first sign-in, not the presence of a name, to classify members.
  const adminClient = createAdminClient()
  const signedInIds = new Set<string>()
  for (let page = 1; ; page++) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    for (const account of data.users) {
      if (account.last_sign_in_at) signedInIds.add(account.id)
    }
    if (!data.nextPage) break
  }
  const memberRows = (users ?? []).map(user => ({
    ...user,
    has_signed_in: signedInIds.has(user.id),
  }))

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

      <UserManagementTable initialUsers={memberRows} canManageAdmins={actor.role === 'super_admin'} />
    </div>
  )
}
