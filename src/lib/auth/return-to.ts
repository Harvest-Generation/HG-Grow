// Post-login destinations must stay on this origin and never point back at an
// auth page (which would redirect again and loop).
const INTERNAL_ORIGIN = 'http://internal.invalid'
const AUTH_PATHS = ['/login', '/register', '/reset-password', '/admin/login', '/auth']

export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  let parsed: URL
  try {
    parsed = new URL(value, INTERNAL_ORIGIN)
  } catch {
    return null
  }
  if (parsed.origin !== INTERNAL_ORIGIN) return null
  // Validate the normalized result: '/.//x', '/%2e//x' or '/a/..//x' normalize
  // to '//x', which browsers and new URL() treat as another host.
  if (parsed.pathname.startsWith('//') || parsed.pathname.startsWith('/\\')) return null
  if (AUTH_PATHS.some(path => parsed.pathname === path || parsed.pathname.startsWith(path + '/'))) return null
  return parsed.pathname + parsed.search
}
