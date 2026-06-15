import { createServerClient } from '@/lib/supabase/server'
import { CreateUserDialog } from '@/components/admin/CreateUserDialog'
import { UserManagementTable } from '@/components/admin/UserManagementTable'

export default async function UsersPage() {
  const supabase = await createServerClient()
  const { data: users } = await supabase
    .from('users')
    .select(`
      id, email, full_name, role, is_active, created_at,
      teacher_assignments!teacher_assignments_learner_id_fkey(
        is_active,
        teacher:users!teacher_assignments_teacher_id_fkey(full_name)
      )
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
            Create and manage learners, teachers, and admins.
          </p>
        </div>
        <div className="w-full md:w-auto">
          <CreateUserDialog />
        </div>
      </div>

      <UserManagementTable initialUsers={users as any[]} />
    </div>
  )
}
