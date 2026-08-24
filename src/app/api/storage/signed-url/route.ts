import { NextResponse } from 'next/server'
import { requireActiveUser, actionError } from '@/lib/auth/authorization'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const path = searchParams.get('path')

    if (!path || path.includes('..') || !path.startsWith('modules/')) {
      return NextResponse.json({ error: 'Missing or invalid path' }, { status: 400 })
    }

    const { user } = await requireActiveUser()
    const adminClient = createAdminClient()

    const { data: version, error: versionError } = await adminClient
      .from('module_versions')
      .select('id, module_id, is_current, modules(is_published, deleted_at)')
      .eq('storage_path', path)
      .eq('is_current', true)
      .maybeSingle()

    const moduleData = version?.modules as { is_published: boolean; deleted_at: string | null } | null
    if (versionError) throw versionError
    if (!version || !moduleData || moduleData.deleted_at) {
      return NextResponse.json({ error: 'Study notes not found' }, { status: 404 })
    }

    if (user.role !== 'admin' && !moduleData.is_published) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data, error } = await adminClient.storage
      .from('study-notes')
      .createSignedUrl(path, 3600)

    if (error) {
      throw error
    }

    return NextResponse.json({ url: data.signedUrl })
  } catch (error) {
    console.error('[storage.signed-url]', error)
    const message = actionError(error, 'Failed to create signed URL')
    const status = message === 'Unauthenticated' ? 401 : message === 'Account is inactive' ? 403 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
