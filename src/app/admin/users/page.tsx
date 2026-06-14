import { createServerClient } from '@/lib/supabase/server'
import { CreateUserDialog } from '@/components/admin/CreateUserDialog'
import { RoleSelector } from '@/components/admin/RoleSelector'
import { Users } from 'lucide-react'
import { format } from 'date-fns'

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
    <div className="space-y-12 md:space-y-20 max-w-6xl mx-auto pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/40 pb-10">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800">
            User Management
          </h2>
          <p className="text-slate-500 text-lg">
            Create and manage learners, teachers, and admins.
          </p>
        </div>
        <div className="w-full md:w-auto">
          <CreateUserDialog />
        </div>
      </div>

      {!users || users.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <div className="p-6 bg-blue-100 rounded-full mb-6">
            <Users className="w-10 h-10 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-800 tracking-tight">No users yet</p>
          <p className="text-slate-500 mt-2">Create the first user to get started.</p>
        </div>
      ) : (
        <div className="bg-white/70 backdrop-blur-xl border border-white/80 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-white/50 bg-white/40">
                <tr>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Name</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Email</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Role</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Teacher</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50">
                {users.map((user: any) => {
                  const activeAssignment = user.teacher_assignments?.find((a: any) => a.is_active)
                  const teacherName = activeAssignment?.teacher?.full_name

                  return (
                    <tr key={user.id} className="hover:bg-white/50 transition-colors">
                      <td className="px-8 py-5">
                        <span className="font-bold text-slate-800">{user.full_name || '—'}</span>
                      </td>
                      <td className="px-8 py-5 text-slate-500 text-sm font-medium">{user.email}</td>
                      <td className="px-8 py-5">
                        <RoleSelector userId={user.id} currentRole={user.role as import('@/lib/types/app.types').UserRole} />
                      </td>
                      <td className="px-8 py-5 text-slate-500 text-sm font-medium">
                        {user.role === 'learner' ? (teacherName || 'None') : '—'}
                      </td>
                      <td className="px-8 py-5">
                        <div className="inline-flex items-center gap-2 bg-white/50 px-3 py-1 rounded-full border border-white/50">
                          <span className={`w-2 h-2 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          <span className="text-xs font-bold text-slate-600">{user.is_active ? 'Active' : 'Inactive'}</span>
                        </div>
                      </td>
                      <td className="px-8 py-5 text-slate-500 text-sm font-medium">
                        {format(new Date(user.created_at), 'd MMM yyyy')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
