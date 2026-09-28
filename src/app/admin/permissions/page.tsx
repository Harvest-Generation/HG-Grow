import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireSuperAdmin } from '@/lib/auth/authorization'
import { loadAdminGrants, loadPermissionCurriculum } from '@/lib/admin/permissions-data'
import { AdminPermissionsEditor } from '@/components/admin/AdminPermissionsEditor'
import { AdminPicker } from './AdminPicker'

export const dynamic = 'force-dynamic'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Super Admin only: the primary place to manage Admin capabilities. Writes go
// through setAdminGrant (RLS + triggers); this page never trusts UI hiding.
export default async function PermissionsPage({ searchParams }: { searchParams: Promise<{ admin?: string }> }) {
  // Normal Admins get a plain 404: the route's existence is not advertised.
  const { supabase } = await requireSuperAdmin().catch(() => notFound())
  const { admin: requested } = await searchParams

  const [{ data: admins, error }, curriculum] = await Promise.all([
    supabase.from('users').select('id, full_name, email').eq('role', 'admin').eq('is_active', true)
      .is('deleted_at', null).order('full_name', { ascending: true }),
    loadPermissionCurriculum(supabase),
  ])
  if (error) throw error

  const list = admins || []
  const selected = list.find(admin => requested && uuidPattern.test(requested) && admin.id === requested) ?? list[0] ?? null
  const grants = selected ? await loadAdminGrants(supabase, selected.id) : null

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Permissions</h1>
        <p className="text-slate-500 mt-1 max-w-3xl">
          Grant Admins system permissions and the Modules they may teach. Super Admins implicitly hold every permission and may teach every Module.
          Promote or demote accounts in <Link href="/admin/users" className="text-indigo-600 hover:underline">Members</Link>.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border bg-white p-10 text-center text-slate-500">
          There are no Admin accounts yet. Promote a member to Admin in Members first.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr] items-start">
          <AdminPicker admins={list} selectedId={selected?.id ?? null} />
          {selected && grants && (
            <div className="space-y-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{selected.full_name || selected.email}</h2>
                <p className="text-sm text-slate-500">{selected.email} · Role: Admin</p>
              </div>
              <AdminPermissionsEditor key={selected.id} userId={selected.id} adminName={selected.full_name || selected.email}
                permissions={grants.permissions} moduleIds={grants.moduleIds} curriculum={curriculum} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
