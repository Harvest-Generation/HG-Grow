import { createServerClient } from '@/lib/supabase/server'
import { CreateUserDialog } from '@/components/admin/CreateUserDialog'
import { RoleSelector } from '@/components/admin/RoleSelector'
import { Users } from 'lucide-react'
import { format } from 'date-fns'

export default async function UsersPage() {
  const supabase = await createServerClient()
  const { data: users } = await supabase
    .from('users')
    .select('id, email, full_name, role, is_active, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/60 pb-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">User Management</h2>
          <p className="text-slate-500 text-sm">Create and manage learners, teachers, and admins.</p>
        </div>
        <CreateUserDialog />
      </div>

      {!users || users.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl mb-4">
            <Users className="w-8 h-8 text-indigo-600" />
          </div>
          <p className="text-xl font-bold text-slate-900">No users yet</p>
          <p className="text-slate-500 mt-2 text-sm">Create the first user to get started.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/60 shadow-sm">
          <table className="w-full text-left">
            <thead className="border-b border-slate-200/60 bg-slate-50/50">
              <tr>
                <th className="px-4 py-3 text-[10px] font-medium text-slate-500 uppercase tracking-widest">Name</th>
                <th className="px-4 py-3 text-[10px] font-medium text-slate-500 uppercase tracking-widest">Email</th>
                <th className="px-4 py-3 text-[10px] font-medium text-slate-500 uppercase tracking-widest">Role</th>
                <th className="px-4 py-3 text-[10px] font-medium text-slate-500 uppercase tracking-widest">Status</th>
                <th className="px-4 py-3 text-[10px] font-medium text-slate-500 uppercase tracking-widest">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-medium text-slate-900 text-sm">{user.full_name || '—'}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-sm">{user.email}</td>
                  <td className="px-4 py-3">
                    <RoleSelector userId={user.id} currentRole={user.role as import('@/lib/types/app.types').UserRole} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                      <span className="text-xs text-slate-600">{user.is_active ? 'Active' : 'Inactive'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs font-serif">
                    {format(new Date(user.created_at), 'd MMM yyyy')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
