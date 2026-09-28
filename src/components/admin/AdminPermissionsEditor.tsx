'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ADMIN_PERMISSIONS, PERMISSION_LABELS, type AdminPermission } from '@/lib/auth/roles'
import { setAdminGrant } from '@/lib/actions/permissions.actions'
import { Button } from '@/components/ui/button'

export type PermissionCurriculum = {
  track: { id: string; title: string }
  modules: { id: string; title: string; module_code: string | null; is_published: boolean }[]
}[]

const PERMISSION_HINTS: Partial<Record<AdminPermission, string>> = {
  manage_sessions: 'Create and manage sessions — only for Modules this Admin may teach.',
  export_analytics: 'Also requires View Analytics.',
}

function TrackCheckbox({ checked, indeterminate, disabled, onChange, label }: {
  checked: boolean; indeterminate: boolean; disabled: boolean; onChange: (checked: boolean) => void; label: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate }, [indeterminate])
  return (
    <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
      <input ref={ref} type="checkbox" className="h-4 w-4" disabled={disabled} checked={checked}
        onChange={event => onChange(event.target.checked)} aria-label={label} />
      Select all modules
    </label>
  )
}

/**
 * Super Admin editor for one Admin's grants. Teaching permissions are exact
 * Module grants; "select all" writes one row per current Module. Modules added
 * to a Track later are NOT granted automatically (least privilege).
 */
export function AdminPermissionsEditor({ userId, adminName, permissions, moduleIds, curriculum }: {
  userId: string
  adminName: string
  permissions: string[]
  moduleIds: string[]
  curriculum: PermissionCurriculum
}) {
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  // Optimistic local copy so bulk changes feel immediate; refreshed from the server after each write.
  const [granted, setGranted] = useState(() => new Set(moduleIds))
  const [system, setSystem] = useState(() => new Set(permissions))
  useEffect(() => { setGranted(new Set(moduleIds)) }, [moduleIds])
  useEffect(() => { setSystem(new Set(permissions)) }, [permissions])

  const allModuleIds = curriculum.flatMap(group => group.modules.map(module => module.id))

  function run(change: () => void, rollback: () => void, request: () => ReturnType<typeof setAdminGrant>) {
    change()
    startTransition(async () => {
      const result = await request()
      if (!result.success) {
        rollback()
        toast.error(result.error)
      }
      router.refresh()
    })
  }

  function toggleSystem(permission: AdminPermission, enabled: boolean) {
    const previous = new Set(system)
    run(() => setSystem(current => {
      const next = new Set(current)
      if (enabled) next.add(permission)
      else next.delete(permission)
      return next
    }), () => setSystem(previous), () => setAdminGrant({ userId, enabled, permission }))
  }

  function setModules(ids: string[], enabled: boolean) {
    const changed = ids.filter(id => granted.has(id) !== enabled)
    if (changed.length === 0) return
    const previous = new Set(granted)
    run(() => setGranted(current => {
      const next = new Set(current)
      for (const id of changed) {
        if (enabled) next.add(id)
        else next.delete(id)
      }
      return next
    }), () => setGranted(previous), () => setAdminGrant({ userId, enabled, moduleIds: changed }))
  }

  const allGranted = allModuleIds.length > 0 && allModuleIds.every(id => granted.has(id))

  return (
    <section className="space-y-8 rounded-2xl border bg-white p-6 shadow-sm" aria-label={`Permissions for ${adminName}`}>
      <div>
        <h3 className="text-lg font-bold text-slate-900">System Permissions</h3>
        <p className="text-sm text-slate-500">Administrative capabilities, independent of which Modules this Admin may teach.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ADMIN_PERMISSIONS.map(permission => (
            <label key={permission} className="flex items-start gap-3 rounded-lg border p-3 hover:bg-slate-50">
              <input type="checkbox" className="mt-0.5 h-4 w-4" disabled={pending} checked={system.has(permission)}
                onChange={event => toggleSystem(permission, event.target.checked)} />
              <span>
                <span className="block text-sm font-semibold text-slate-800">{PERMISSION_LABELS[permission]}</span>
                {PERMISSION_HINTS[permission] && <span className="block text-xs text-slate-500">{PERMISSION_HINTS[permission]}</span>}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Teaching Permissions</h3>
            <p className="text-sm text-slate-500 max-w-2xl">
              Modules this Admin may teach or be assigned to. Hosting a session also needs Host / Manage Sessions.
              Selecting all grants each current Module individually; Modules added later must be granted separately.
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pending || allGranted || allModuleIds.length === 0}
              onClick={() => setModules(allModuleIds, true)}>Select All Modules</Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending || granted.size === 0}
              onClick={() => setModules(allModuleIds, false)}>Clear All</Button>
          </div>
        </div>

        {curriculum.length === 0 && <p className="mt-4 text-sm text-slate-500">No Modules exist yet.</p>}
        <div className="mt-4 space-y-4">
          {curriculum.map(({ track, modules }) => {
            const ids = modules.map(module => module.id)
            const count = ids.filter(id => granted.has(id)).length
            return (
              <fieldset key={track.id} className="rounded-xl border p-4">
                <legend className="px-1 text-sm font-bold text-slate-900">{track.title}</legend>
                {modules.length === 0 ? (
                  <p className="text-sm text-slate-500">This Track has no Modules.</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3 border-b pb-3 mb-3">
                      <TrackCheckbox label={`Select all modules in ${track.title}`} disabled={pending}
                        checked={count === ids.length} indeterminate={count > 0 && count < ids.length}
                        onChange={checked => setModules(ids, checked)} />
                      <span className="text-xs text-slate-500 tabular-nums">{count} / {ids.length}</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {modules.map(module => (
                        <label key={module.id} className="flex items-center gap-3 text-sm pl-2">
                          <input type="checkbox" className="h-4 w-4" disabled={pending} checked={granted.has(module.id)}
                            onChange={event => setModules([module.id], event.target.checked)} />
                          <span>
                            {module.module_code && <span className="font-mono text-xs text-slate-500 mr-1.5">{module.module_code}</span>}
                            {module.title}
                            {!module.is_published && <span className="ml-2 text-xs text-amber-700">(unpublished)</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </fieldset>
            )
          })}
        </div>
      </div>
    </section>
  )
}
