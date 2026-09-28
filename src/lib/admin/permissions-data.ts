import 'server-only'
import { groupByTrack } from '@/lib/curriculum/hierarchy'
import type { PermissionCurriculum } from '@/components/admin/AdminPermissionsEditor'
import type { createServerClient } from '@/lib/supabase/server'

type ServerClient = Awaited<ReturnType<typeof createServerClient>>

/** Tracks with their (non-deleted) Modules, for teaching-permission editing. Call after requireSuperAdmin(). */
export async function loadPermissionCurriculum(supabase: ServerClient): Promise<PermissionCurriculum> {
  const { data, error } = await supabase.from('modules')
    .select('id, parent_id, title, module_code, module_order, is_published').is('deleted_at', null)
  if (error) throw error
  return groupByTrack(data || []).map(({ track, modules }) => ({
    track: { id: track.id, title: track.title },
    modules: modules.map(module => ({
      id: module.id, title: module.title, module_code: module.module_code, is_published: module.is_published,
    })),
  }))
}

export async function loadAdminGrants(supabase: ServerClient, userId: string) {
  const [permissions, teaching] = await Promise.all([
    supabase.from('admin_permissions').select('permission').eq('user_id', userId),
    supabase.from('module_teaching_permissions').select('module_id').eq('user_id', userId),
  ])
  if (permissions.error) throw permissions.error
  if (teaching.error) throw teaching.error
  return {
    permissions: (permissions.data || []).map(row => row.permission),
    moduleIds: (teaching.data || []).map(row => row.module_id),
  }
}
