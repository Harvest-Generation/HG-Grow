import { NextResponse } from 'next/server'
import { AuthorizationError, requireActiveUser, actionError } from '@/lib/auth/authorization'

const SIGNED_URL_TTL_SECONDS = 600

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const path = searchParams.get('path')

    if (!path || path.includes('..') || !path.startsWith('modules/')) {
      return NextResponse.json({ error: 'Missing or invalid path' }, { status: 400 })
    }

    // No service role: every step runs as the caller, under RLS.
    const { supabase } = await requireActiveUser()

    const { data: version, error: versionError } = await supabase
      .from('module_versions')
      .select('id, module_id')
      .eq('storage_path', path)
      .eq('is_current', true)
      .maybeSingle()

    if (versionError) throw versionError
    if (!version) {
      return NextResponse.json({ error: 'Study notes not found' }, { status: 404 })
    }

    // Learners: completed module. Admins: teaching or curriculum grant. Super Admin: all.
    const { data: allowed, error: accessError } = await supabase.rpc('can_access_module_notes', {
      target_module_id: version.module_id,
    })
    if (accessError) throw accessError
    if (!allowed) {
      return NextResponse.json({ error: 'Study notes unlock after you complete this module.' }, { status: 403 })
    }

    // Signing with the caller's client makes storage RLS re-check the object.
    // Short-lived: a signed URL is a bearer link, so a copied/shared URL stops
    // working quickly; the viewer requests a fresh one each time it loads.
    const { data, error } = await supabase.storage
      .from('study-notes')
      .createSignedUrl(path, SIGNED_URL_TTL_SECONDS)

    if (error) {
      throw error
    }

    return NextResponse.json({ url: data.signedUrl })
  } catch (error) {
    console.error('[storage.signed-url]', error)
    const message = actionError(error, 'Failed to create signed URL')
    const status = error instanceof AuthorizationError
      ? (error.code === 'UNAUTHENTICATED' ? 401 : 403)
      : 500
    return NextResponse.json({ error: message }, { status })
  }
}
