import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import vm from 'node:vm'

const nativeRequire = createRequire(import.meta.url)
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
function compile(path, dependencies = {}) {
  const exports = {}
  const output = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(output, {
    exports, URL, Error, Date, Map, Set, Intl, JSON, Response, Request, console: { error() {}, log() {} }, process,
    require: name => name in dependencies ? dependencies[name] : nativeRequire(name),
  })
  return exports
}
const plain = value => JSON.parse(JSON.stringify(value))

const roles = compile('src/lib/auth/roles.ts')
const navigation = compile('src/lib/navigation.ts')
const hierarchy = compile('src/lib/curriculum/hierarchy.ts')
const metrics = compile('src/lib/reporting/metrics.ts', { '@/lib/curriculum/hierarchy': hierarchy })
const csv = compile('src/lib/reporting/csv.ts')
const filters = compile('src/lib/reporting/filters.ts', { './metrics': metrics })
const exporter = compile('src/lib/reporting/export.ts', { './metrics': metrics })

// Fixture curriculum: Foundations (HG101..HG103), Discipleship (HG201).
const T1 = 'aaaaaaaa-0000-4000-8000-000000000001', T2 = 'aaaaaaaa-0000-4000-8000-000000000002'
const M101 = 'bbbbbbbb-0000-4000-8000-000000000101', M102 = 'bbbbbbbb-0000-4000-8000-000000000102'
const M103 = 'bbbbbbbb-0000-4000-8000-000000000103', M201 = 'bbbbbbbb-0000-4000-8000-000000000201'
const modules = [
  { id: T1, parent_id: null, title: 'Foundations', module_order: 1 },
  { id: T2, parent_id: null, title: 'Discipleship', module_order: 2 },
  { id: M102, parent_id: T1, title: 'Water Baptism', module_code: 'HG102', module_order: 2 },
  { id: M101, parent_id: T1, title: 'Salvation', module_code: 'HG101', module_order: 1 },
  { id: M103, parent_id: T1, title: 'Holy Spirit', module_code: 'HG103', module_order: 3 },
  { id: M201, parent_id: T2, title: 'Prayer', module_code: 'HG201', module_order: 1 },
]

// ------------------------------------------------------------- navigation
test('Learners never get Sessions or staff navigation; Permissions is Super Admin only', () => {
  const keys = (role, permissions = []) => navigation.buildNavigation(role, permissions).map(item => item.key)
  const learner = keys('user')
  for (const key of ['sessions', 'tracking', 'analytics', 'permissions', 'members', 'curriculum']) assert.ok(!learner.includes(key), key)
  assert.ok(keys('admin').includes('sessions'), 'every Admin sees Sessions (teaching-only Admins)')
  assert.ok(!keys('admin', roles.ADMIN_PERMISSIONS).includes('permissions'), 'Admins never see Permissions, whatever they hold')
  assert.ok(keys('super_admin').includes('permissions'))
  assert.deepEqual(plain(keys('super_admin')), ['dashboard', 'curriculum', 'sessions', 'tracking', 'analytics', 'members', 'permissions', 'settings'])
})

test('Admin administration items appear only with the matching permission', () => {
  const hrefs = permissions => navigation.buildNavigation('admin', permissions).map(item => item.href)
  assert.ok(!hrefs([]).some(href => ['/admin/tracking', '/admin/analytics', '/admin/modules', '/admin/users'].includes(href)))
  assert.ok(hrefs(['view_session_tracking']).includes('/admin/tracking'))
  assert.ok(hrefs(['view_analytics']).includes('/admin/analytics'))
  assert.ok(hrefs(['manage_curriculum']).includes('/admin/modules'))
  assert.ok(hrefs(['manage_users']).includes('/admin/users'))
  assert.ok(!hrefs(['manage_sessions']).includes('/admin/tracking'), 'hosting does not imply tracking')
  assert.ok(navigation.buildNavigation('admin', []).every(item => !/teacher/i.test(item.name + item.href)), 'no Teacher terminology')
})

test('Admin role home is the canonical /admin area', () => {
  assert.equal(roles.roleHome('admin'), '/admin')
  assert.equal(roles.roleHome('super_admin'), '/admin')
  assert.equal(roles.roleHome('user'), '/learner')
})

// -------------------------------------------------------------- hierarchy
test('Tracks group their Modules in order; Track rows never count as completions', () => {
  const groups = hierarchy.groupByTrack(modules)
  assert.deepEqual(groups.map(group => group.track.title), ['Foundations', 'Discipleship'])
  assert.deepEqual(groups[0].modules.map(module => module.module_code), ['HG101', 'HG102', 'HG103'])
  const progress = plain(hierarchy.trackProgress(modules, new Set([M101, M102, T1])))
  assert.deepEqual(progress[0], { trackId: T1, title: 'Foundations', completed: 2, total: 3, percent: 67 })
  assert.deepEqual(progress[1], { trackId: T2, title: 'Discipleship', completed: 0, total: 1, percent: 0 })
})

test('optional Module headings group lessons without changing direct Track lessons', () => {
  const direct = [{ title: 'Salvation', module_group: null }, { title: 'Prayer', module_group: null }]
  assert.deepEqual(plain(hierarchy.groupLessons(direct)), [{ title: null, lessons: direct }])

  const mixed = [
    { title: 'Salvation', module_group: 'Foundations' },
    { title: 'Prayer', module_group: 'Practice' },
    { title: 'Baptism', module_group: 'Foundations' },
    { title: 'Welcome', module_group: null },
  ]
  assert.deepEqual(plain(hierarchy.groupLessons(mixed)), [
    { title: 'Foundations', lessons: [mixed[0], mixed[2]] },
    { title: 'Practice', lessons: [mixed[1]] },
    { title: null, lessons: [mixed[3]] },
  ])
})

// ---------------------------------------------------------------- metrics
const sessions = [
  { id: 's1', module_id: M101, title: 'HG101 Jan', starts_at: '2026-01-10T10:00:00.000Z', ends_at: '2026-01-10T12:00:00.000Z', status: 'completed', teacher_ids: ['john'] },
  { id: 's2', module_id: M101, title: 'HG101 Feb', starts_at: '2026-02-10T10:00:00.000Z', ends_at: '2026-02-10T12:00:00.000Z', status: 'completed', teacher_ids: ['john', 'sarah'] },
  { id: 's3', module_id: M102, title: 'HG102 Feb', starts_at: '2026-02-20T10:00:00.000Z', ends_at: '2026-02-20T12:00:00.000Z', status: 'cancelled', teacher_ids: ['john'] },
  { id: 's4', module_id: M201, title: 'HG201 future', starts_at: '2027-01-10T10:00:00.000Z', ends_at: '2027-01-10T12:00:00.000Z', status: 'scheduled', teacher_ids: ['sarah'] },
]
const attendances = [
  { session_id: 's1', learner_id: 'l1', completion_granted_at: '2026-01-10T10:05:00.000Z' },
  { session_id: 's2', learner_id: 'l1', completion_granted_at: null }, // repeat attendance, same Module
  { session_id: 's2', learner_id: 'l2', completion_granted_at: '2026-02-10T10:05:00.000Z' },
]
const completions = [
  { learner_id: 'l1', module_id: M101, completed_at: '2026-01-10T10:05:00.000Z' },
  { learner_id: 'l2', module_id: M101, completed_at: '2026-02-10T10:05:00.000Z' },
  { learner_id: 'l1', module_id: M101, completed_at: '2026-01-10T10:05:00.000Z' }, // duplicate row must not double count
  { learner_id: 'l3', module_id: T1, completed_at: '2026-03-01T00:00:00.000Z' }, // legacy progress on a Track row
  { learner_id: 'l3', module_id: M201, completed_at: '2025-12-31T23:00:00.000Z' }, // previous year
]
const NOW = new Date('2026-06-01T00:00:00.000Z')

test('sessions in a month exclude cancelled and other months', () => {
  assert.equal(metrics.sessionsInMonth(sessions, 2026, 2), 1)
  assert.equal(metrics.sessionsInMonth(sessions, 2026, 1), 1)
  assert.equal(metrics.sessionsInMonth(sessions, 2026, 3), 0)
})

test('completions count unique learner + Module, exclude Tracks, respect the year', () => {
  const { from, to } = metrics.yearRange(2026)
  assert.equal(metrics.uniqueCompletions(completions, modules, from, to), 2)
  assert.equal(metrics.uniqueCompletions(completions, modules), 3, 'all time: l1/HG101, l2/HG101, l3/HG201')
})

test('module performance: held sessions only, unique attendees despite repeat attendance', () => {
  const rows = plain(metrics.modulePerformance(modules, sessions, attendances, completions, NOW))
  assert.ok(!rows.some(row => row.moduleId === T1), 'Tracks are not Modules')
  const hg101 = rows.find(row => row.moduleId === M101)
  assert.deepEqual({ held: hg101.sessionsHeld, attendees: hg101.uniqueAttendees, completed: hg101.uniqueCompleted, track: hg101.trackTitle, latest: hg101.latestSession },
    { held: 2, attendees: 2, completed: 2, track: 'Foundations', latest: '2026-02-10T10:00:00.000Z' })
  assert.equal(rows.find(row => row.moduleId === M102).sessionsHeld, 0, 'cancelled sessions are not held')
  assert.equal(rows.find(row => row.moduleId === M201).sessionsHeld, 0, 'future sessions are not held')
})

test('session participation counts attendees and completions granted per session', () => {
  const rows = plain(metrics.sessionParticipation(sessions, modules, attendances))
  const s2 = rows.find(row => row.id === 's2')
  assert.deepEqual({ attendees: s2.attendees, granted: s2.completionsGranted, track: s2.trackTitle, code: s2.moduleCode }, { attendees: 2, granted: 1, track: 'Foundations', code: 'HG101' })
})

test('teaching activity comes from session teachers, not permissions', () => {
  const rows = plain(metrics.teachingActivity(sessions, attendances, NOW))
  assert.deepEqual(rows.find(row => row.adminId === 'john'), { adminId: 'john', sessionsTaught: 2, uniqueLearners: 2, modulesTaught: 1 })
  assert.deepEqual(rows.find(row => row.adminId === 'sarah'), { adminId: 'sarah', sessionsTaught: 1, uniqueLearners: 2, modulesTaught: 1 })
})

test('completion by Track and filters by Track/Module/teacher/status', () => {
  const byTrack = plain(metrics.completionByTrack(modules, completions))
  assert.deepEqual(byTrack.find(row => row.trackId === T1), { trackId: T1, trackTitle: 'Foundations', modules: 3, completions: 2, learnersCompleted: 2 })
  const ids = f => metrics.filterSessions(sessions, modules, f).map(session => session.id)
  assert.deepEqual(plain(ids({ trackId: T1 })), ['s1', 's2', 's3'])
  assert.deepEqual(plain(ids({ moduleId: M102 })), ['s3'])
  assert.deepEqual(plain(ids({ teacherId: 'sarah' })), ['s2', 's4'])
  assert.deepEqual(plain(ids({ status: 'cancelled' })), ['s3'])
  assert.deepEqual(plain(ids(metrics.monthRange(2026, 2))), ['s2', 's3'])
})

test('monthly trend counts non-cancelled sessions and their check-ins', () => {
  const trend = plain(metrics.monthlyTrend(sessions, attendances, 6, NOW))
  assert.equal(trend.length, 6)
  assert.deepEqual(trend.find(point => point.month === '2026-02'), { month: '2026-02', label: trend.find(point => point.month === '2026-02').label, sessions: 1, attendances: 2 })
})

// ---------------------------------------------------------- filters / CSV
test('report filters drop invalid values and treat "to" dates as inclusive', () => {
  const parsed = plain(filters.parseReportFilters({ year: '2026', month: '13', track: 'not-a-uuid', module: M101, status: 'bogus', teacher: T1 }, NOW))
  assert.equal(parsed.month, null)
  assert.equal(parsed.trackId, undefined)
  assert.equal(parsed.moduleId, M101)
  assert.equal(parsed.status, undefined)
  assert.equal(parsed.from, '2026-01-01T00:00:00.000Z')
  const dated = plain(filters.parseReportFilters({ from: '2026-02-01', to: '2026-02-28' }, NOW))
  assert.deepEqual([dated.from, dated.to], ['2026-02-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z'])
  assert.equal(plain(filters.parseReportFilters({ year: '1800' }, NOW)).year, 2026)
})

test('CSV output escapes quotes and neutralises spreadsheet formulas; parser round-trips', () => {
  const out = csv.toCsv(['a', 'b'], [{ a: '=HYPERLINK("x")', b: 'Tan, "John"' }, { a: '-1', b: null }])
  assert.equal(out, 'a,b\r\n"\'=HYPERLINK(""x"")","Tan, ""John"""\r\n\'-1,\r\n')
  assert.deepEqual(plain(csv.parseCsv('﻿email,full_name\r\n"a@x.com","Tan, ""J"""\n\n b@x.com ,B\n')),
    [['email', 'full_name'], ['a@x.com', 'Tan, "J"'], [' b@x.com ', 'B']])
})

test('completion export: Modules only, provenance from source session, name/email only', () => {
  const rows = plain(exporter.buildCompletionRows({
    progress: [
      { learner_id: 'l1', module_id: M101, status: 'completed', completed_at: '2026-01-10T10:05:00.000Z', completion_method: 'qr_attendance', source_session_id: 's1' },
      { learner_id: 'l2', module_id: M102, status: 'completed', completed_at: '2026-02-01T00:00:00.000Z', completion_method: 'manual_admin', source_session_id: null },
      { learner_id: 'l3', module_id: T1, status: 'completed', completed_at: '2026-03-01T00:00:00.000Z', completion_method: 'migration', source_session_id: null },
    ],
    modules,
    learners: new Map([['l1', { full_name: 'Learner One', email: 'one@x.test' }], ['l2', { full_name: 'Learner Two', email: 'two@x.test' }], ['l3', { full_name: 'L3', email: 'three@x.test' }]]),
    sessions: new Map([['s1', { title: 'HG101 Jan', starts_at: '2026-01-10T10:00:00.000Z', teacher_ids: ['john', 'sarah'] }]]),
    teacherNames: new Map([['john', 'John Tan'], ['sarah', 'Sarah Lim']]),
    filters: {},
  }))
  assert.equal(rows.length, 2, 'Track row excluded')
  assert.deepEqual(Object.keys(rows[0]).sort(), [...exporter.COMPLETION_EXPORT_COLUMNS].sort())
  const one = rows.find(row => row.learner_email === 'one@x.test')
  assert.deepEqual([one.track, one.module_code, one.session_title, one.teachers, one.completion_method], ['Foundations', 'HG101', 'HG101 Jan', 'John Tan; Sarah Lim', 'qr_attendance'])
  const filtered = exporter.buildCompletionRows({
    progress: [{ learner_id: 'l1', module_id: M101, status: 'completed', completed_at: '2026-01-10T10:05:00.000Z', completion_method: 'qr_attendance', source_session_id: null }],
    modules, learners: new Map([['l1', { full_name: 'x', email: 'x@x' }]]), sessions: new Map(), teacherNames: new Map(),
    filters: { trackId: T2 },
  })
  assert.equal(filtered.length, 0, 'Track filter applies')
})

// ------------------------------------------------------ authorization gates
class AuthorizationError extends Error {
  constructor(code, message) { super(message); this.code = code }
}
function authApi({ role, permissions = [] }) {
  const calls = []
  const client = {
    from(table) {
      const chain = {
        upsert: (rows, options) => { calls.push({ table, op: 'upsert', rows, options }); return Promise.resolve({ error: null }) },
        delete: () => { calls.push({ table, op: 'delete' }); return chain },
        eq: () => chain, in: (column, values) => { calls.push({ table, op: 'in', column, values }); return Promise.resolve({ error: null }) },
        then: resolve => resolve({ error: null }),
      }
      return chain
    },
  }
  const user = { id: 'actor', role }
  const requireActiveUser = async () => ({ supabase: client, user })
  const requireAdmin = async () => {
    if (role === 'user') throw new AuthorizationError('FORBIDDEN', 'Admin access required')
    return { supabase: client, user, admin: user }
  }
  return {
    calls,
    api: {
      AuthorizationError,
      actionError: (error, fallback) => error instanceof AuthorizationError ? error.message : fallback,
      requireActiveUser, requireAdmin,
      requireSuperAdmin: async () => {
        if (role !== 'super_admin') throw new AuthorizationError('FORBIDDEN', 'Super Admin access required')
        return { supabase: client, admin: user }
      },
      requirePermission: async permission => {
        const context = await requireAdmin()
        if (role !== 'super_admin' && !permissions.includes(permission)) throw new AuthorizationError('FORBIDDEN', 'Permission required: ' + permission)
        return context
      },
    },
  }
}
const loadGrants = auth => compile('src/lib/actions/permissions.actions.ts', {
  'next/cache': { revalidatePath() {} }, '@/lib/auth/authorization': auth.api, '@/lib/auth/roles': roles, './activity.actions': { logEvent: async () => {} },
})
const ADMIN_ID = 'cccccccc-0000-4000-8000-000000000001'

test('only Super Admins can grant system or teaching permissions', async () => {
  for (const role of ['user', 'admin']) {
    const auth = authApi({ role, permissions: roles.ADMIN_PERMISSIONS })
    const grants = loadGrants(auth)
    assert.equal((await grants.setAdminGrant({ userId: ADMIN_ID, enabled: true, permission: 'manage_sessions' })).success, false)
    assert.equal((await grants.setAdminGrant({ userId: ADMIN_ID, enabled: true, moduleIds: [M101, M102] })).success, false)
    assert.equal(auth.calls.length, 0, `${role} never reaches the database`)
  }
})

test('"select all in Track" writes one exact-Module grant row per Module, never the Track', async () => {
  const auth = authApi({ role: 'super_admin' })
  const result = await loadGrants(auth).setAdminGrant({ userId: ADMIN_ID, enabled: true, moduleIds: [M101, M102, M103, M101] })
  assert.equal(result.success, true)
  const upsert = auth.calls.find(call => call.op === 'upsert')
  assert.equal(upsert.table, 'module_teaching_permissions')
  assert.deepEqual(plain(upsert.rows).map(row => row.module_id), [M101, M102, M103], 'one row per distinct Module')
  assert.ok(plain(upsert.rows).every(row => row.user_id === ADMIN_ID && row.granted_by === 'actor'))
  assert.equal(auth.calls.filter(call => call.op === 'upsert').length, 1, 'single atomic statement')
})

test('export route requires View Analytics AND Export Analytics before any data access', async () => {
  let serviceClients = 0
  const load = auth => compile('src/app/api/reports/completions/route.ts', {
    'next/server': { NextResponse: Object.assign(function (body, init) { return { body, status: init?.status ?? 200, headers: init?.headers } }, {
      json: (body, init) => ({ body, status: init?.status ?? 200 }),
    }) },
    '@/lib/auth/authorization': auth.api,
    '@/lib/supabase/admin': { createAdminClient: () => { serviceClients++; throw new Error('unexpected') } },
    '@/lib/actions/activity.actions': { logEvent: async () => {} },
    '@/lib/reporting/filters': filters, '@/lib/reporting/export': exporter, '@/lib/reporting/csv': csv,
    '@/lib/datetime': { APP_TIME_ZONE: 'UTC' },
    '@/lib/supabase/paginate': compile('src/lib/supabase/paginate.ts'),
  })
  for (const permissions of [[], ['view_analytics'], ['export_analytics']]) {
    const response = await load(authApi({ role: 'admin', permissions })).GET(new Request('http://localhost/api/reports/completions?format=csv'))
    assert.equal(response.status, 403, permissions.join('+') || 'none')
  }
  assert.equal((await load(authApi({ role: 'user' })).GET(new Request('http://localhost/api/reports/completions'))).status, 403)
  assert.equal(serviceClients, 0, 'no data is read without both permissions')
})

test('Tracking, Analytics and Export no longer depend on permanent teacher assignments', () => {
  for (const path of ['src/lib/actions/tracking.actions.ts', 'src/lib/actions/analytics.actions.ts', 'src/lib/reporting/data.ts',
    'src/lib/reporting/metrics.ts', 'src/app/api/reports/completions/route.ts', 'src/lib/actions/learner.actions.ts', 'src/app/admin/page.tsx']) {
    const source = read(path)
    assert.doesNotMatch(source, /teacher_assignments|learner_progress_teacher_id_fkey|\.teacher_id\b/, path)
  }
  assert.match(read('src/lib/reporting/data.ts'), /session_teachers\(admin_id\)/)
  assert.match(read('src/lib/actions/learner.actions.ts'), /get_my_completions/)
})

test('Permissions page and member editor are Super Admin only', () => {
  assert.match(read('src/app/admin/permissions/page.tsx'), /await requireSuperAdmin\(\)/)
  assert.match(read('src/app/admin/users/[id]/page.tsx'), /await requireSuperAdmin\(\)/)
})

test('Sessions area is open to Admins, mutations stay behind session management', () => {
  const sessions = read('src/lib/actions/sessions.actions.ts')
  assert.match(sessions, /export async function listSessions[\s\S]*?await requireAdmin\(\)/)
  assert.match(sessions, /export async function getSessionDetails[\s\S]*?await requireSessionViewer\(/)
  for (const action of ['updateSession', 'closeSession', 'issueSessionQr', 'revokeSessionQr', 'addSessionAttendees']) {
    assert.match(sessions, new RegExp(`export async function ${action}[\\s\\S]*?await requireSessionManager\\(`), action)
  }
  assert.match(sessions, /export async function createSession[\s\S]*?requirePermission\('manage_sessions'\)/)
  assert.match(read('src/app/admin/sessions/page.tsx'), /await requireAdmin\(\)/)
})

test('account provisioning never sets or sends a known password', () => {
  const auth = read('src/lib/actions/auth.actions.ts')
  const schema = read('src/lib/schemas/user.schema.ts')
  assert.doesNotMatch(schema, /password\s*:/)
  assert.match(auth, /password: randomBytes\(32\)\.toString\('base64url'\)/)
  assert.match(auth, /shouldCreateUser: false/)
  assert.match(auth, /if \(parsed\.data\.role !== 'user'\) await requireSuperAdmin\(\)/)
  assert.match(auth, /role !== 'user' && admin\.role !== 'super_admin'/)
})

// ----------------------------------------------------------- time zones
const datetime = compile('src/lib/datetime.ts')

test('reporting month/year boundaries follow the organization time zone', () => {
  const sgt = plain(metrics.monthRange(2026, 10, 'Asia/Singapore'))
  assert.deepEqual(sgt, { from: '2026-09-30T16:00:00.000Z', to: '2026-10-31T16:00:00.000Z' })
  // 07:30 on 1 Oct in UTC+8 is 23:30 UTC on 30 Sep: an October session locally.
  const early = [{ id: 'x', module_id: M101, title: 't', starts_at: '2026-09-30T23:30:00.000Z', ends_at: '2026-10-01T01:30:00.000Z', status: 'completed', teacher_ids: [] }]
  assert.equal(metrics.sessionsInMonth(early, 2026, 10, 'Asia/Singapore'), 1)
  assert.equal(metrics.sessionsInMonth(early, 2026, 10, 'UTC'), 0)
  // DST: New York midnight on 1 Apr is 04:00 UTC, on 1 Jan 05:00 UTC.
  assert.equal(metrics.zonedMidnight(2026, 4, 1, 'America/New_York'), '2026-04-01T04:00:00.000Z')
  assert.equal(metrics.zonedMidnight(2026, 1, 1, 'America/New_York'), '2026-01-01T05:00:00.000Z')
  const dated = plain(filters.parseReportFilters({ from: '2026-10-01', to: '2026-10-31' }, NOW, 'Asia/Singapore'))
  assert.deepEqual([dated.from, dated.to], ['2026-09-30T16:00:00.000Z', '2026-10-31T16:00:00.000Z'])
  const trend = plain(metrics.monthlyTrend(early, [], 3, new Date('2026-10-15T00:00:00Z'), 'Asia/Singapore'))
  assert.deepEqual(trend.map(point => [point.month, point.sessions]), [['2026-08', 0], ['2026-09', 0], ['2026-10', 1]])
})

test('displayed times use the app time zone on server and client alike', () => {
  assert.equal(datetime.formatInAppZone('2026-09-30T23:30:00.000Z', 'EEE d MMM yyyy, HH:mm', 'Asia/Singapore'), 'Thu 1 Oct 2026, 07:30')
  assert.match(datetime.formatInAppZone('2026-09-30T23:30:00.000Z', 'd MMM yyyy', 'UTC'), /^30 Sep\w* 2026$/, 'same instant is still 30 Sep in UTC')
  assert.equal(datetime.formatInAppZone('2026-09-30T23:30:00.000Z', 'HH:mm', 'Asia/Singapore'), '07:30')
  assert.equal(datetime.APP_TIME_ZONE, 'UTC', 'defaults to UTC when unset')
})

test('period filters compare instants, not strings (API "+00:00" vs "Z" formats)', () => {
  // "2026-05-01T00:00:00+00:00" < "2026-05-01T00:00:00.000Z" as strings, but it is the same instant.
  assert.equal(metrics.inRange('2026-05-01T00:00:00+00:00', '2026-04-01T00:00:00.000Z', '2026-05-01T00:00:00.000Z'), false)
  assert.equal(metrics.inRange('2026-04-01T00:00:00+00:00', '2026-04-01T00:00:00.000Z', '2026-05-01T00:00:00.000Z'), true)
  assert.equal(metrics.inRange('2026-04-30T23:59:59.999+00:00', undefined, '2026-05-01T00:00:00.000Z'), true)
  assert.equal(metrics.inRange('2026-05-01T08:00:00+08:00', '2026-04-01T00:00:00.000Z', '2026-05-01T00:00:00.000Z'), false, 'offsets are respected')
  assert.equal(metrics.inRange(null, undefined, undefined), false)
})
