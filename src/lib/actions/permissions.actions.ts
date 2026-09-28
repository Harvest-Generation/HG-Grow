'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireSuperAdmin, actionError } from '@/lib/auth/authorization'
import { ADMIN_PERMISSIONS } from '@/lib/auth/roles'
import type { ActionResult } from '@/lib/types/app.types'
import { logEvent } from './activity.actions'

const grantSchema = z.object({
  userId: z.string().uuid(),
  enabled: z.boolean(),
  permission: z.enum(ADMIN_PERMISSIONS).optional(),
  moduleId: z.string().uuid().optional(),
  /** Bulk teaching grant ("select all in Track" / "select all Modules"): one row per Module. */
  moduleIds: z.array(z.string().uuid()).min(1).max(500).optional(),
}).refine(value => [value.permission, value.moduleId, value.moduleIds].filter(Boolean).length === 1,
  'Specify one permission, module, or module list')

export async function setAdminGrant(input: z.infer<typeof grantSchema>): Promise<ActionResult> {
  try {
    const { supabase, admin } = await requireSuperAdmin()
    const value = grantSchema.parse(input)
    // Use the authenticated client: RLS pins granted_by to the real actor, and
    // database triggers reject non-Admin recipients and Track-level grants.
    if (value.permission) {
      const query = value.enabled
        ? supabase.from('admin_permissions').upsert({ user_id: value.userId, permission: value.permission, granted_by: admin.id }, { onConflict: 'user_id,permission' })
        : supabase.from('admin_permissions').delete().eq('user_id', value.userId).eq('permission', value.permission)
      const { error } = await query
      if (error) throw error
    } else {
      const moduleIds = Array.from(new Set(value.moduleIds ?? [value.moduleId!]))
      // A single statement: the whole bulk grant/revoke commits or fails together.
      const query = value.enabled
        ? supabase.from('module_teaching_permissions').upsert(
          moduleIds.map(moduleId => ({ user_id: value.userId, module_id: moduleId, granted_by: admin.id })),
          { onConflict: 'user_id,module_id', ignoreDuplicates: true })
        : supabase.from('module_teaching_permissions').delete().eq('user_id', value.userId).in('module_id', moduleIds)
      const { error } = await query
      if (error) {
        if (error.code === '23514') return { success: false, error: error.message }
        throw error
      }
    }
    await logEvent(admin.id, 'permission_changed', 'users', value.userId, {
      account_id: value.userId, action: value.enabled ? 'granted' : 'revoked',
      ...(value.permission ? { permission: value.permission } : { module_ids: Array.from(new Set(value.moduleIds ?? [value.moduleId!])) }),
    })
    revalidatePath(`/admin/users/${value.userId}`)
    revalidatePath('/admin/permissions')
    return { success: true, data: undefined }
  } catch (error) {
    return { success: false, error: actionError(error, 'Unable to update permission') }
  }
}
