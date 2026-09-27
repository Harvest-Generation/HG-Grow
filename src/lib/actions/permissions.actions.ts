'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireSuperAdmin, actionError } from '@/lib/auth/authorization'
import { ADMIN_PERMISSIONS } from '@/lib/auth/roles'
import type { ActionResult } from '@/lib/types/app.types'

const grantSchema = z.object({
  userId: z.string().uuid(),
  enabled: z.boolean(),
  permission: z.enum(ADMIN_PERMISSIONS).optional(),
  moduleId: z.string().uuid().optional(),
}).refine(value => Boolean(value.permission) !== Boolean(value.moduleId), 'Specify one permission or module')

export async function setAdminGrant(input: z.infer<typeof grantSchema>): Promise<ActionResult> {
  try {
    const { supabase, admin } = await requireSuperAdmin()
    const value = grantSchema.parse(input)
    // Use the authenticated client: RLS pins granted_by to the real actor.
    if (value.permission) {
      const query = value.enabled
        ? supabase.from('admin_permissions').upsert({ user_id: value.userId, permission: value.permission, granted_by: admin.id }, { onConflict: 'user_id,permission' })
        : supabase.from('admin_permissions').delete().eq('user_id', value.userId).eq('permission', value.permission)
      const { error } = await query
      if (error) throw error
    } else if (value.moduleId) {
      const query = value.enabled
        ? supabase.from('module_teaching_permissions').upsert({ user_id: value.userId, module_id: value.moduleId, granted_by: admin.id }, { onConflict: 'user_id,module_id' })
        : supabase.from('module_teaching_permissions').delete().eq('user_id', value.userId).eq('module_id', value.moduleId)
      const { error } = await query
      if (error) throw error
    }
    revalidatePath(`/admin/users/${value.userId}`)
    return { success: true, data: undefined }
  } catch (error) {
    return { success: false, error: actionError(error, 'Unable to update permission') }
  }
}
