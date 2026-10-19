import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import vm from 'node:vm'

const nativeRequire = createRequire(import.meta.url)
const warnings = []
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
function compile(path, dependencies = {}) {
  const exports = {}
  const output = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(output, {
    exports, URL, Error, console: { error() {}, log() {}, warn: line => warnings.push(String(line)) }, process,
    require: name => name in dependencies ? dependencies[name] : nativeRequire(name),
  })
  return exports
}

const qr = compile('src/lib/sessions/qr.ts')
const returnTo = compile('src/lib/auth/return-to.ts')
const roles = compile('src/lib/auth/roles.ts')
const status = compile('src/lib/sessions/status.ts')
const paginate = compile('src/lib/supabase/paginate.ts')
const TOKEN = 'Abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE'
const SESSION_ID = '5e551011-0000-4000-8000-000000000001'

test('QR tokens must be 256-bit base64url strings; session UUIDs are rejected', () => {
  assert.equal(TOKEN.length, 43)
  assert.ok(qr.isWellFormedQrToken(TOKEN))
  for (const bad of [SESSION_ID, '', TOKEN + 'x', TOKEN.slice(1) + '/', null, 42, '../' + TOKEN.slice(3)]) {
    assert.equal(qr.isWellFormedQrToken(bad), false, String(bad))
  }
})

test('scanned QR text only ever maps to the internal check-in route', () => {
  assert.deepEqual({ ...qr.parseScannedQr(`https://lms.example.org/check-in/${TOKEN}`) }, { kind: 'check-in', path: `/check-in/${TOKEN}` })
  // A foreign host is accepted, but navigation stays on this origin.
  assert.deepEqual({ ...qr.parseScannedQr(`https://evil.example/check-in/${TOKEN}?x=1`) }, { kind: 'check-in', path: `/check-in/${TOKEN}` })
  assert.deepEqual({ ...qr.parseScannedQr(`/check-in/${TOKEN}/`) }, { kind: 'check-in', path: `/check-in/${TOKEN}` })
  assert.equal(qr.parseScannedQr(`https://lms.example.org/enroll?eventId=${SESSION_ID}`).kind, 'legacy')
  for (const bad of [`https://lms.example.org/check-in/${SESSION_ID}`, 'javascript:alert(1)', 'hello',
    `https://lms.example.org/check-in/${TOKEN}/extra`, `https://lms.example.org/learner?next=/check-in/${TOKEN}`]) {
    assert.equal(qr.parseScannedQr(bad).kind, 'unrecognized', bad)
  }
})

test('every scan failure has a user-facing message', () => {
  for (const result of [...qr.SCAN_FAILURE_RESULTS, 'error']) {
    assert.ok(qr.SCAN_FAILURE_MESSAGES[result]?.title, result)
  }
  for (const result of qr.SCAN_SUCCESS_RESULTS) assert.ok(qr.isScanSuccess(result))
  assert.equal(qr.isScanSuccess('invalid_token'), false)
})

test('returnTo preserves check-in paths and rejects open redirects and auth loops', () => {
  assert.equal(returnTo.safeReturnTo(`/check-in/${TOKEN}`), `/check-in/${TOKEN}`)
  assert.equal(returnTo.safeReturnTo('/learner/modules?tab=1'), '/learner/modules?tab=1')
  for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example/x', '/\t/evil.example', 'check-in',
    '/.//evil.example', '/%2e//evil.example', '/a/..//evil.example', '/./\\evil.example', '/%2E%2E//evil.example',
    '/login', '/login?returnTo=/login', '/register', '/auth/callback?returnTo=/x', '/admin/login', '/reset-password', null, '']) {
    assert.equal(returnTo.safeReturnTo(bad), null, String(bad))
  }
})

test('session phase and QR display states', () => {
  const now = new Date('2026-10-01T10:00:00Z')
  const base = { status: 'scheduled', startsAt: '2026-10-01T09:30:00Z', endsAt: '2026-10-01T11:00:00Z' }
  assert.equal(status.sessionPhase(base, now), 'in_progress')
  assert.equal(status.sessionPhase({ ...base, startsAt: '2026-10-02T09:00:00Z', endsAt: '2026-10-02T10:00:00Z' }, now), 'upcoming')
  assert.equal(status.sessionPhase({ ...base, status: 'completed' }, now), 'past')
  assert.equal(status.sessionPhase({ ...base, status: 'cancelled' }, now), 'cancelled')
  const live = { expiresAt: '2026-10-01T11:30:00Z', revokedAt: null }
  assert.equal(status.qrDisplayState({ status: 'active' }, live, now), 'active')
  assert.equal(status.qrDisplayState({ status: 'active' }, { ...live, revokedAt: '2026-10-01T09:59:00Z' }, now), 'revoked')
  assert.equal(status.qrDisplayState({ status: 'active' }, { ...live, expiresAt: '2026-10-01T09:00:00Z' }, now), 'expired')
  assert.equal(status.qrDisplayState({ status: 'cancelled' }, live, now), 'cancelled')
  assert.equal(status.qrDisplayState({ status: 'active' }, null, now), 'none')
})

// ---------------------------------------------------------------- actions
class AuthorizationError extends Error {
  constructor(code, message) { super(message); this.code = code; this.name = 'AuthorizationError' }
}

function fakeAuthorization({ role = 'user', active = true, authenticated = true, rpc = {} } = {}) {
  const calls = []
  const client = {
    // Thenable like supabase-js; .range() serves page 0 and then an empty page.
    rpc: (name, args) => {
      calls.push({ name, args })
      const handler = rpc[name]
      const result = Promise.resolve(handler ? handler(args) : { data: null, error: { message: 'unexpected rpc ' + name } })
      result.range = from => from === 0 ? result : Promise.resolve({ data: [], error: null })
      return result
    },
  }
  const user = { id: 'actor', role, email: 'a@test.invalid', fullName: null }
  const requireActiveUser = async () => {
    if (!authenticated) throw new AuthorizationError('UNAUTHENTICATED', 'Unauthenticated')
    if (!active) throw new AuthorizationError('INACTIVE_ACCOUNT', 'Account is inactive')
    return { supabase: client, user }
  }
  const requireAdmin = async () => {
    const context = await requireActiveUser()
    if (!roles.isAdmin(context.user.role)) throw new AuthorizationError('FORBIDDEN', 'Admin access required')
    return { ...context, admin: context.user }
  }
  return {
    calls,
    api: {
      AuthorizationError,
      actionError: (error, fallback) => error instanceof AuthorizationError ? error.message : fallback,
      requireActiveUser,
      requireAdmin,
      requirePermission: async permission => {
        const context = await requireAdmin()
        const { data } = await client.rpc('has_admin_permission', { requested_permission: permission })
        if (!data) throw new AuthorizationError('FORBIDDEN', 'Permission required: ' + permission)
        return context
      },
      requireSessionManager: async sessionId => {
        const context = await requireAdmin()
        const { data } = await client.rpc('is_session_manager', { target_session_id: sessionId })
        if (!data) throw new AuthorizationError('FORBIDDEN', 'Session access denied')
        return context
      },
    },
  }
}

function loadSessionActions(authorization) {
  let serviceClients = 0
  const actions = compile('src/lib/actions/sessions.actions.ts', {
    '@/lib/datetime': compile('src/lib/datetime.ts'),
    'next/cache': { revalidatePath() {} },
    '@/lib/auth/roles': roles,
    '@/lib/auth/authorization': authorization.api,
    '@/lib/sessions/qr': qr,
    '@/lib/supabase/paginate': paginate,
    '@/lib/supabase/admin': { createAdminClient: () => { serviceClients++; throw new Error('unexpected service client') } },
  })
  return { actions, serviceClients: () => serviceClients }
}

const successPayload = result => ({
  data: {
    result,
    session: { id: SESSION_ID, title: 'Foundations Class', starts_at: '2026-10-01T09:30:00Z', ends_at: '2026-10-01T11:00:00Z' },
    module: { id: 'module', title: 'Salvation', module_code: 'HG101' },
    teachers: ['Teacher A', 'Teacher B'],
    attendance: { scanned_at: '2026-10-01T09:40:00Z' },
    progress: { completed_at: '2026-10-01T09:40:00Z' },
    notes_unlocked: true,
  },
  error: null,
})

test('scanSessionQr sends only the token; identity and completion are server-derived', async () => {
  const authorization = fakeAuthorization({ rpc: { scan_session_qr: () => successPayload('completed') } })
  const { actions, serviceClients } = loadSessionActions(authorization)
  const outcome = await actions.scanSessionQr(TOKEN)
  assert.equal(outcome.ok, true)
  assert.equal(outcome.data.result, 'completed')
  assert.equal(outcome.data.module.moduleCode, 'HG101')
  assert.deepEqual([...outcome.data.teachers], ['Teacher A', 'Teacher B'])
  assert.deepEqual(authorization.calls.map(call => call.name), ['scan_session_qr'])
  assert.deepEqual(Object.keys(authorization.calls[0].args), ['qr_token'])
  assert.equal(serviceClients(), 0)
})

test('duplicate scans surface as a friendly idempotent success', async () => {
  for (const result of ['already_attended', 'attended_previously_completed']) {
    const authorization = fakeAuthorization({ rpc: { scan_session_qr: () => successPayload(result) } })
    const outcome = await loadSessionActions(authorization).actions.scanSessionQr(TOKEN)
    assert.equal(outcome.ok, true)
    assert.equal(outcome.data.result, result)
    assert.equal(outcome.data.notesUnlocked, true)
  }
})

test('scan failures map to explicit states without touching the database unnecessarily', async () => {
  const unauthenticated = fakeAuthorization({ authenticated: false })
  assert.deepEqual({ ...await loadSessionActions(unauthenticated).actions.scanSessionQr(TOKEN) }, { ok: false, result: 'unauthenticated' })
  assert.equal(unauthenticated.calls.length, 0)

  const inactive = fakeAuthorization({ active: false })
  assert.deepEqual({ ...await loadSessionActions(inactive).actions.scanSessionQr(TOKEN) }, { ok: false, result: 'inactive_account' })
  assert.equal(inactive.calls.length, 0)

  const malformed = fakeAuthorization()
  assert.deepEqual({ ...await loadSessionActions(malformed).actions.scanSessionQr(SESSION_ID) }, { ok: false, result: 'invalid_token' })
  assert.equal(malformed.calls.length, 0, 'session UUID never reaches the database as a credential')

  for (const result of ['revoked_token', 'expired_token', 'session_cancelled', 'session_not_open']) {
    const authorization = fakeAuthorization({ rpc: { scan_session_qr: () => ({ data: { result }, error: null }) } })
    assert.deepEqual({ ...await loadSessionActions(authorization).actions.scanSessionQr(TOKEN) }, { ok: false, result })
  }
  assert.ok(warnings.some(line => line.includes('"qr_scan_rejected"') && line.includes('token_fingerprint')), 'rejected scans are logged')
  assert.ok(warnings.every(line => !line.includes(TOKEN)), 'the raw token is never logged')
  const unknown = fakeAuthorization({ rpc: { scan_session_qr: () => ({ data: { result: 'surprise' }, error: null }) } })
  assert.deepEqual({ ...await loadSessionActions(unknown).actions.scanSessionQr(TOKEN) }, { ok: false, result: 'error' })
})

const sessionInput = { title: 'Foundations', startDate: '2026-10-01', endDate: '2026-10-01', teacherIds: [SESSION_ID] }
const MODULE_ID = '5e551011-0000-4000-8000-0000000000aa'

test('session creation requires manage_sessions before any database write', async () => {
  const learner = fakeAuthorization({ role: 'user' })
  const denied = await loadSessionActions(learner).actions.createSession(MODULE_ID, sessionInput)
  assert.equal(denied.success, false)
  assert.equal(learner.calls.length, 0)

  const ungranted = fakeAuthorization({ role: 'admin', rpc: { has_admin_permission: () => ({ data: false }) } })
  const result = await loadSessionActions(ungranted).actions.createSession(MODULE_ID, sessionInput)
  assert.equal(result.success, false)
  assert.match(result.error, /manage_sessions/)
  assert.deepEqual(ungranted.calls.map(call => call.name), ['has_admin_permission'])
})

test('teaching permission is enforced by the database RPC and its message is surfaced', async () => {
  const authorization = fakeAuthorization({ role: 'admin', rpc: {
    has_admin_permission: () => ({ data: true }),
    create_curriculum_session: () => ({ data: null, error: { code: '42501', message: 'Module teaching permission required' } }),
  } })
  const { actions, serviceClients } = loadSessionActions(authorization)
  const result = await actions.createSession(MODULE_ID, sessionInput)
  assert.deepEqual({ ...result }, { success: false, error: 'Module teaching permission required' })
  assert.deepEqual(Object.keys(authorization.calls[1].args).sort(),
    ['session_ends_at', 'session_starts_at', 'session_title', 'target_module_id', 'teacher_ids'])
  assert.equal(serviceClients(), 0)
})

test('internal database errors are not leaked to the client', async () => {
  const authorization = fakeAuthorization({ role: 'admin', rpc: {
    has_admin_permission: () => ({ data: true }),
    create_curriculum_session: () => ({ data: null, error: { code: 'XX000', message: 'relation secret_table leaked' } }),
  } })
  const result = await loadSessionActions(authorization).actions.createSession(MODULE_ID, sessionInput)
  assert.equal(result.success, false)
  assert.doesNotMatch(result.error, /secret_table/)
})

test('QR management requires session management and returns only a check-in path', async () => {
  const unrelated = fakeAuthorization({ role: 'admin', rpc: { is_session_manager: () => ({ data: false }) } })
  const denied = await loadSessionActions(unrelated).actions.issueSessionQr(SESSION_ID)
  assert.equal(denied.success, false)
  assert.deepEqual(unrelated.calls.map(call => call.name), ['is_session_manager'])

  const manager = fakeAuthorization({ role: 'admin', rpc: {
    is_session_manager: () => ({ data: true }),
    issue_session_qr_token: () => ({ data: [{ token: TOKEN, token_id: 'tid', token_valid_from: 'a', token_expires_at: 'b' }], error: null }),
  } })
  const issued = await loadSessionActions(manager).actions.issueSessionQr(SESSION_ID)
  assert.equal(issued.success, true)
  assert.equal(issued.data.checkInPath, `/check-in/${TOKEN}`)
  assert.equal(JSON.stringify(issued.data).includes(SESSION_ID), false, 'QR payload does not expose the session id')
})

// ------------------------------------------------------- signed note URLs
function loadSignedUrlRoute({ allowed, authenticated = true, version = { id: 'v', module_id: 'm' } }) {
  const signed = []
  const client = {
    from: () => {
      const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: version, error: null }) }
      return chain
    },
    rpc: async (name, args) => { assert.equal(name, 'can_access_module_notes'); assert.equal(args.target_module_id, 'm'); return { data: allowed, error: null } },
    storage: { from: bucket => ({ createSignedUrl: async path => { signed.push({ bucket, path }); return { data: { signedUrl: 'signed://' + path }, error: null } } }) },
  }
  const route = compile('src/app/api/storage/signed-url/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    '@/lib/auth/authorization': {
      AuthorizationError,
      actionError: (error, fallback) => error instanceof AuthorizationError ? error.message : fallback,
      requireActiveUser: async () => {
        if (!authenticated) throw new AuthorizationError('UNAUTHENTICATED', 'Unauthenticated')
        return { supabase: client, user: { id: 'learner', role: 'user' } }
      },
    },
  })
  return { route, signed }
}
const notePath = 'modules/m/en/1/notes.pdf'
const noteRequest = path => new Request('http://localhost/api/storage/signed-url?path=' + encodeURIComponent(path))

test('signed note URLs are refused before completion and signed as the caller after', async () => {
  const locked = loadSignedUrlRoute({ allowed: false })
  const denied = await locked.route.GET(noteRequest(notePath))
  assert.equal(denied.status, 403)
  assert.equal(locked.signed.length, 0)

  const unlocked = loadSignedUrlRoute({ allowed: true })
  const granted = await unlocked.route.GET(noteRequest(notePath))
  assert.equal(granted.status, 200)
  assert.deepEqual(unlocked.signed, [{ bucket: 'study-notes', path: notePath }])

  assert.equal((await loadSignedUrlRoute({ allowed: true, authenticated: false }).route.GET(noteRequest(notePath))).status, 401)
  assert.equal((await loadSignedUrlRoute({ allowed: true }).route.GET(noteRequest('modules/../secret'))).status, 400)
  assert.equal((await loadSignedUrlRoute({ allowed: true, version: null }).route.GET(noteRequest(notePath))).status, 404)
})

// ------------------------------------------------------------- proxy flow
function loadMiddleware(user) {
  const middleware = compile('src/lib/supabase/middleware.ts', {
    '@/lib/auth/roles': roles,
    '@/lib/auth/return-to': returnTo,
    '@supabase/ssr': { createServerClient: () => ({
      auth: { getUser: async () => ({ data: { user } }), signOut: async () => {} },
      from: () => {
        const chain = { select: () => chain, eq: () => chain, single: async () => ({ data: { role: 'user', is_active: true, deleted_at: null } }) }
        return chain
      },
    }) },
    'next/server': { NextResponse: {
      next: () => ({ kind: 'next', cookies: { set() {} } }),
      redirect: url => ({ kind: 'redirect', url: new URL(String(url)) }),
      json: (body, init) => ({ kind: 'json', body, status: init?.status }),
    } },
  })
  return href => {
    const nextUrl = new URL(href)
    nextUrl.clone = () => new URL(nextUrl.href)
    return middleware.updateSession({ url: href, nextUrl, cookies: { getAll: () => [], set() {} } })
  }
}

test('unauthenticated check-in links go to login with the token preserved', async () => {
  const response = await loadMiddleware(null)(`http://localhost/check-in/${TOKEN}`)
  assert.equal(response.kind, 'redirect')
  assert.equal(response.url.pathname, '/login')
  assert.equal(response.url.searchParams.get('returnTo'), `/check-in/${TOKEN}`)
})

test('after login the check-in path is resumed, and unsafe returnTo values cannot loop or escape', async () => {
  const visit = loadMiddleware({ id: 'learner' })
  const resumed = await visit(`http://localhost/login?returnTo=${encodeURIComponent(`/check-in/${TOKEN}`)}`)
  assert.equal(resumed.url.pathname, `/check-in/${TOKEN}`)
  assert.equal(resumed.url.host, 'localhost')
  for (const bad of ['/login', '//evil.example/x', 'https://evil.example', '/.//evil.example', '/%2e//evil.example']) {
    const response = await visit(`http://localhost/login?returnTo=${encodeURIComponent(bad)}`)
    assert.equal(response.url.host, 'localhost')
    assert.equal(response.url.pathname, '/learner', bad)
  }
  assert.equal((await visit(`http://localhost/check-in/${TOKEN}`)).kind, 'next', 'authenticated check-in page renders')
})

// ------------------------------------------------------ migration invariants
const migration = read('supabase/migrations/20260927150100_phase2_curriculum_sessions.sql')

test('Phase 2 migration keeps one canonical session model and hashed, revocable tokens', () => {
  assert.match(migration, /ALTER TABLE public\.events RENAME TO curriculum_sessions/)
  assert.match(migration, /ALTER TABLE public\.event_attendances RENAME TO session_attendances/)
  assert.doesNotMatch(migration, /CREATE TABLE public\.(curriculum_sessions|session_attendances|events)\b/)
  assert.match(migration, /token_hash bytea NOT NULL/)
  assert.match(migration, /sha256\(convert_to\(qr_token, 'UTF8'\)\)/)
  assert.match(migration, /extensions\.gen_random_bytes\(32\)/)
  assert.match(migration, /revoked_at timestamptz/)
  assert.match(migration, /GRANT SELECT \(id, session_id, valid_from, expires_at, revoked_at, created_by, created_at\)\s+ON public\.session_qr_tokens TO authenticated/)
  assert.doesNotMatch(migration, /cohort_label/, 'sessions never write learner cohorts')
})

test('scan RPC derives identity from auth.uid(), is atomic and restricted', () => {
  const scan = migration.slice(migration.indexOf('CREATE FUNCTION public.scan_session_qr'), migration.indexOf('CREATE FUNCTION public.get_my_module_completion'))
  assert.match(scan, /scan_session_qr\(qr_token text\) RETURNS jsonb/)
  assert.match(scan, /SECURITY DEFINER SET search_path = ''/)
  assert.match(scan, /learner uuid := auth\.uid\(\)/)
  assert.match(scan, /ON CONFLICT \(session_id, learner_id\) DO NOTHING/)
  assert.match(scan, /WHERE lp\.status <> 'completed'/, 'first completion provenance is never overwritten')
  assert.match(scan, /'session_attendance_recorded'[\s\S]*'module_completed'/)
  assert.doesNotMatch(scan, /EXCEPTION\s+WHEN/, 'errors roll back instead of being swallowed')
  assert.match(migration, /REVOKE ALL ON FUNCTION[\s\S]*public\.scan_session_qr\(text\)[\s\S]*FROM PUBLIC, anon, service_role/)
})

test('study-note storage policy is completion-gated, not open to all authenticated users', () => {
  const policy = migration.slice(migration.indexOf('CREATE POLICY "storage: study notes read authorized current version"'))
  assert.match(migration, /DROP POLICY IF EXISTS "storage: study notes read accessible current version"/)
  assert.match(policy, /public\.can_access_module_notes\(mv\.module_id\)/)
  const notes = migration.slice(migration.indexOf('CREATE FUNCTION public.can_access_module_notes'), migration.indexOf('REVOKE ALL ON FUNCTION public.is_session_teacher'))
  assert.match(notes, /p\.status = 'completed'/)
  assert.match(notes, /public\.can_teach_module\(m\.id\)/)
  assert.match(notes, /public\.has_admin_permission\('manage_curriculum'\)/)
})

const checkinFixes = read('supabase/migrations/20260927160000_phase2_checkin_fixes.sql')

test('first QR scan upgrades a manual row and never overwrites an existing check-in time', () => {
  const scan = checkinFixes.slice(checkinFixes.indexOf('FUNCTION public.scan_session_qr'), checkinFixes.indexOf('FUNCTION public.add_session_attendees'))
  assert.match(scan, /ON CONFLICT \(session_id, learner_id\) DO UPDATE SET scanned_at = EXCLUDED\.scanned_at, attendance_method = 'qr'\s+WHERE a\.scanned_at IS NULL/)
  assert.doesNotMatch(scan, /UPDATE public\.session_qr_tokens/, 'scanning never consumes or revokes the shared QR')
  assert.match(checkinFixes, /SELECT target\.id, l, NULL, now\(\), 'manual'/, 'manual rows carry only a manual time')
  assert.match(checkinFixes, /attendance_method = 'manual' AND scanned_at IS NULL AND manual_recorded_at IS NOT NULL/)
})

test('manual completion cannot overwrite a completion that won the race', () => {
  const manual = checkinFixes.slice(checkinFixes.indexOf('FUNCTION public.set_module_completion'), checkinFixes.indexOf('FUNCTION public.list_session_attendance_candidates'))
  assert.match(manual, /completion_method = 'manual_admin', source_session_id = NULL[\s\S]*?WHERE lp\.status <> 'completed'\s+RETURNING lp\.id INTO won/)
  assert.match(manual, /IF won IS NULL THEN\s+RETURN jsonb_build_object\('changed', false/)
})

test('attendee picker is authorized by session management, not legacy assignments', async () => {
  const picker = checkinFixes.slice(checkinFixes.indexOf('FUNCTION public.list_session_attendance_candidates'))
  assert.match(picker, /IF NOT public\.is_session_manager\(target_session_id\)/)
  assert.doesNotMatch(picker, /teacher_assignments|is_assigned_teacher/)
  const denied = fakeAuthorization({ role: 'admin', rpc: { is_session_manager: () => ({ data: false }) } })
  assert.deepEqual([...await loadSessionActions(denied).actions.getAttendanceCandidates(SESSION_ID)], [])
  assert.deepEqual(denied.calls.map(call => call.name), ['is_session_manager'])
  const manager = fakeAuthorization({ role: 'admin', rpc: {
    is_session_manager: () => ({ data: true }),
    list_session_attendance_candidates: () => ({ data: [{ candidate_id: 'l1', candidate_name: 'L One', candidate_email: 'l1@x' }], error: null }),
  } })
  const { actions, serviceClients } = loadSessionActions(manager)
  assert.deepEqual([...(await actions.getAttendanceCandidates(SESSION_ID))].map(row => ({ ...row })), [{ id: 'l1', full_name: 'L One', email: 'l1@x' }])
  assert.equal(serviceClients(), 0)
})

const dates = compile('src/lib/datetime.ts')
test('whole-day bounds include both dates in the organization zone', () => {
  const single = dates.sessionDateBounds('2026-10-19', '2026-10-19', 'Asia/Kuala_Lumpur')
  assert.equal(single.startsAt, '2026-10-18T16:00:00.000Z')
  assert.equal(single.endsAt, '2026-10-19T15:59:59.999Z')
  const range = dates.sessionDateBounds('2026-10-19', '2026-10-21', 'Asia/Kuala_Lumpur')
  assert.equal(range.endsAt, '2026-10-21T15:59:59.999Z')
  assert.equal(dates.appDate(single.startsAt, 'Asia/Kuala_Lumpur'), '2026-10-19')
})

test('whole-day bounds follow daylight saving changes', () => {
  const spring = dates.sessionDateBounds('2026-03-08', '2026-03-08', 'America/New_York')
  const fall = dates.sessionDateBounds('2026-11-01', '2026-11-01', 'America/New_York')
  assert.equal(Date.parse(spring.endsAt) - Date.parse(spring.startsAt) + 1, 23 * 3600000)
  assert.equal(Date.parse(fall.endsAt) - Date.parse(fall.startsAt) + 1, 25 * 3600000)
})

test('session input rejects reversed or invalid dates before writing', async () => {
  const authorization = fakeAuthorization({ role: 'admin' })
  const { actions } = loadSessionActions(authorization)
  for (const input of [
    { ...sessionInput, endDate: '2026-09-30' },
    { ...sessionInput, startDate: '2026-02-30' },
  ]) {
    assert.equal((await actions.createSession(MODULE_ID, input)).success, false)
  }
  assert.equal(authorization.calls.length, 0)
})
