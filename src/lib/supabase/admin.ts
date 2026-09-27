import 'server-only'

/**
 * Service-role Supabase client — SERVER ONLY.
 * NEVER import this in a Client Component or expose SUPABASE_SERVICE_ROLE_KEY to the browser.
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database.types'

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error(
      '[createAdminClient] NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.'
    )
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
