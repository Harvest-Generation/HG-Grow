'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ADMIN_PERMISSIONS, type AdminPermission } from '@/lib/auth/roles'
import { setAdminGrant } from '@/lib/actions/permissions.actions'

const labels: Record<AdminPermission, string> = {
  manage_sessions: 'Manage sessions', view_session_tracking: 'View session tracking',
  view_analytics: 'View analytics', export_analytics: 'Export analytics',
  manage_curriculum: 'Manage curriculum', manage_users: 'Manage learners',
}

export function AdminPermissionsEditor({ userId, permissions, moduleIds, modules }: {
  userId: string; permissions: string[]; moduleIds: string[]; modules: { id: string; title: string }[]
}) {
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  function update(enabled: boolean, grant: { permission?: AdminPermission; moduleId?: string }) {
    startTransition(async () => {
      const result = await setAdminGrant({ userId, enabled, ...grant })
      if (!result.success) toast.error(result.error)
      else router.refresh()
    })
  }
  return <section className="space-y-6 rounded-xl border p-6">
    <h3 className="text-xl font-semibold">Admin permissions</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      {ADMIN_PERMISSIONS.map(permission => <label key={permission} className="flex items-center gap-3">
        <input type="checkbox" disabled={pending} checked={permissions.includes(permission)}
          onChange={event => update(event.target.checked, { permission })} />{labels[permission]}
      </label>)}
    </div>
    <h4 className="font-semibold">Modules this Admin may teach</h4>
    <p className="text-sm text-muted-foreground">Session management also requires Manage sessions. Teaching grants apply to individual modules.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {modules.map(module => <label key={module.id} className="flex items-center gap-3">
        <input type="checkbox" disabled={pending} checked={moduleIds.includes(module.id)}
          onChange={event => update(event.target.checked, { moduleId: module.id })} />{module.title}
      </label>)}
    </div>
  </section>
}
