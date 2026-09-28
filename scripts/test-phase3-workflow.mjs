// Phase 3 local workflow: real Supabase Auth/PostgREST/RLS and the actual
// server-action/route sources (only Next cookie/cache plumbing is substituted).
// Covers the Phase 3 manual scenarios. Local Supabase only.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'
import { createClient } from '@supabase/supabase-js'

const settings = JSON.parse(execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(settings.API_URL).hostname), 'Local Supabase only')
process.env.NEXT_PUBLIC_SUPABASE_URL = settings.API_URL
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = settings.ANON_KEY
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const service = createClient(settings.API_URL, settings.SERVICE_ROLE_KEY, options)
let currentClient
const nativeRequire = createRequire(import.meta.url)
const cache = new Map()
function load(path) {
  path = resolve(path)
  if (cache.has(path)) return cache.get(path)
  const exports = {}
  cache.set(path, exports)
  const localRequire = name => {
    if (name === 'server-only') return {}
    if (name === '@/lib/supabase/server') return { createServerClient: async () => currentClient }
    if (name === '@/lib/supabase/admin') return { createAdminClient: () => service }
    if (name === 'next/cache') return { revalidatePath() {} }
    if (name === 'next/navigation') return { redirect() { throw Error('Unexpected redirect') } }
    if (name.startsWith('@/')) return load(resolve('src', name.slice(2)) + '.ts')
    if (name.startsWith('.')) return load(resolve(dirname(path), name) + '.ts')
    return nativeRequire(name)
  }
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: localRequire, process, console, URL, Date, Map, Set, Intl, JSON, setTimeout, clearTimeout, Request, Response, Buffer }, { filename: path })
  return exports
}
const grants = load('src/lib/actions/permissions.actions.ts')
const sessions = load('src/lib/actions/sessions.actions.ts')
const learner = load('src/lib/actions/learner.actions.ts')
const tracking = load('src/lib/actions/tracking.actions.ts')
const analytics = load('src/lib/actions/analytics.actions.ts')
const accounts = load('src/lib/actions/auth.actions.ts')
const filters = load('src/lib/reporting/filters.ts')
const exportRoute = load('src/app/api/reports/completions/route.ts')

const password = 'Phase3Workflow9!'
const run = crypto.randomUUID().slice(0, 8)
const people = {}
const moduleIds = {}
const sessionIds = []
const log = message => console.log('  ✓ ' + message)
async function ok(query) {
  const result = await query
  assert.equal(result.error, null, result.error?.message)
  return result.data
}
async function action(promise) {
  const result = await promise
  assert.equal(result.success, true, result.error)
  return result.data
}
async function login(person) {
  currentClient = createClient(settings.API_URL, settings.ANON_KEY, options)
  await ok(currentClient.auth.signInWithPassword({ email: person.email, password }))
}
const grantedCodes = async userId => (await ok(service.from('module_teaching_permissions').select('modules(module_code, parent_id)').eq('user_id', userId)))
  .map(row => row.modules).sort((a, b) => a.module_code.localeCompare(b.module_code))
const inHour = offset => new Date(Date.now() + offset * 3600_000).toISOString()
const exportAs = async query => {
  const response = await exportRoute.GET(new Request(`http://localhost/api/reports/completions?${query}`))
  return { status: response.status, type: response.headers.get('content-type'), text: await response.text() }
}

try {
  for (const [key, name, role] of [['super', 'P3 Super', 'super_admin'], ['john', 'John Tan', 'admin'], ['sarah', 'Sarah Lim', 'admin'],
    ['full', 'Full Admin', 'admin'], ['learner', 'P3 Learner', 'user']]) {
    const email = `${key}-${run}@phase3.invalid`
    const data = await ok(service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } }))
    people[key] = { id: data.user.id, email, name }
    if (role !== 'user') await ok(service.from('users').update({ role }).eq('id', data.user.id))
  }
  const [foundations, discipleship] = await ok(service.from('modules').insert([
    { title: `Foundations ${run}`, is_published: true, module_order: 900 },
    { title: `Discipleship ${run}`, is_published: true, module_order: 901 },
  ]).select('id'))
  moduleIds.foundations = foundations.id
  moduleIds.discipleship = discipleship.id
  for (const [code, parent, order] of [['HG101', foundations.id, 1], ['HG102', foundations.id, 2], ['HG103', foundations.id, 3], ['HG201', discipleship.id, 1]]) {
    const [row] = await ok(service.from('modules').insert({ title: `${code} ${run}`, module_code: code, parent_id: parent, module_order: order, is_published: true }).select('id'))
    moduleIds[code] = row.id
  }

  // Super Admin configuration.
  await login(people.super)
  await action(grants.setAdminGrant({ userId: people.john.id, enabled: true, permission: 'manage_sessions' }))
  await action(grants.setAdminGrant({ userId: people.john.id, enabled: true, moduleIds: [moduleIds.HG101, moduleIds.HG102] }))
  assert.deepEqual((await grantedCodes(people.john.id)).map(row => row.module_code), ['HG101', 'HG102'], 'John gets exactly HG101/HG102')
  log('Super Admin granted John manage_sessions + HG101/HG102 (no unrelated Modules)')
  const trackGrant = await grants.setAdminGrant({ userId: people.john.id, enabled: true, moduleIds: [moduleIds.foundations] })
  assert.equal(trackGrant.success, false)
  assert.match(trackGrant.error, /Module within a Track/)
  log('A Track cannot receive a teaching grant')
  await action(grants.setAdminGrant({ userId: people.sarah.id, enabled: true, moduleId: moduleIds.HG101 }))
  const allModules = [moduleIds.HG101, moduleIds.HG102, moduleIds.HG103, moduleIds.HG201]
  await action(grants.setAdminGrant({ userId: people.full.id, enabled: true, moduleIds: allModules }))
  const fullGrants = await grantedCodes(people.full.id)
  assert.deepEqual(fullGrants.map(row => row.module_code), ['HG101', 'HG102', 'HG103', 'HG201'])
  assert.ok(fullGrants.every(row => row.parent_id), 'only child Modules granted')
  log('Select All Modules stored 4 individual Module grants for the full-teaching Admin')

  // John: partial Track admin.
  await login(people.john)
  assert.equal((await grants.setAdminGrant({ userId: people.john.id, enabled: true, moduleId: moduleIds.HG103 })).success, false, 'Admin cannot self-grant')
  const options = await sessions.getSessionModuleOptions()
  const offered = options.filter(row => row.parent_id).map(row => row.module_code).sort()
  assert.deepEqual(offered, ['HG101', 'HG102'], 'create form offers only teachable Modules')
  assert.ok(options.some(row => row.id === moduleIds.foundations) && !options.some(row => row.id === moduleIds.discipleship), 'Tracks only as group headings')
  const candidates = await action(sessions.getSessionTeacherCandidates(moduleIds.HG101))
  assert.ok(candidates.some(row => row.id === people.sarah.id) && candidates.some(row => row.id === people.full.id))
  const hg102Candidates = await action(sessions.getSessionTeacherCandidates(moduleIds.HG102))
  assert.ok(!hg102Candidates.some(row => row.id === people.sarah.id), 'Sarah is not offered for HG102')
  const input = { title: `HG101 Class ${run}`, startsAt: inHour(-0.2), endsAt: inHour(1), teacherIds: [people.john.id, people.sarah.id] }
  const denied = await sessions.createSession(moduleIds.HG103, { ...input, teacherIds: [people.john.id] })
  assert.equal(denied.success, false)
  const { sessionId } = await action(sessions.createSession(moduleIds.HG101, input))
  sessionIds.push(sessionId)
  const qr = await action(sessions.issueSessionQr(sessionId))
  log('John hosts HG101 (with Sarah teaching); cannot host HG103')

  // Sarah: teaching-only.
  await login(people.sarah)
  const sarahSessions = await sessions.listSessions()
  assert.ok(sarahSessions.some(row => row.id === sessionId), 'teaching-only Admin sees her assigned session')
  const details = await sessions.getSessionDetails(sessionId)
  assert.equal(details.canManage, false)
  assert.equal(details.qr, null, 'no QR metadata for non-managers')
  assert.equal((await sessions.createSession(moduleIds.HG101, { ...input, teacherIds: [people.sarah.id] })).success, false)
  assert.equal((await sessions.issueSessionQr(sessionId)).success, false)
  assert.equal((await sessions.updateSession(sessionId, input)).success, false)
  assert.equal((await sessions.addSessionAttendees(sessionId, [people.learner.id])).success, false)
  log('Sarah sees the assigned session read-only; cannot create/edit/QR/add attendance')

  // Learner completion.
  await login(people.learner)
  assert.equal((await sessions.listSessions()).length, 0, 'learners get no session management list')
  const scan = await sessions.scanSessionQr(qr.checkInPath.replace('/check-in/', ''))
  assert.equal(scan.ok && scan.data.result, 'completed')
  const dashboard = await action(learner.getLearnerDashboardData())
  const journey = dashboard.journey.find(row => row.trackId === moduleIds.foundations)
  assert.deepEqual({ completed: journey.completed, total: journey.total }, { completed: 1, total: 3 }, 'Growth Journey counts child Modules only')
  const done = dashboard.completed.find(row => row.id === moduleIds.HG101)
  assert.equal(done.trackTitle, `Foundations ${run}`)
  assert.equal(done.provenance.sessionTitle, input.title)
  assert.deepEqual([...done.provenance.teachers].sort(), ['John Tan', 'Sarah Lim'])
  log('Learner scan completes HG101; Growth Journey 1/3; Completed Curriculum shows session + teachers')

  // Tracking scope.
  await login(people.john)
  const own = await action(tracking.getTrackingReport(filters.parseReportFilters({})))
  assert.equal(own.scope, 'own')
  assert.deepEqual([...own.sessions.map(row => row.id)], [sessionId])
  assert.equal(own.sessions[0].completionsGranted, 1)
  assert.deepEqual([...own.sessions[0].teacherNames].sort(), ['John Tan', 'Sarah Lim'])
  assert.equal((await analytics.getAdminAnalytics()).success, false, 'no View Analytics')
  assert.equal((await exportAs('format=csv')).status, 403, 'no Export Analytics')
  await login(people.super)
  const organization = await action(tracking.getTrackingReport(filters.parseReportFilters({ track: moduleIds.foundations })))
  assert.equal(organization.scope, 'organization')
  const hg101 = organization.modules.find(row => row.moduleId === moduleIds.HG101)
  assert.deepEqual({ held: hg101.sessionsHeld, attendees: hg101.uniqueAttendees, completed: hg101.uniqueCompleted }, { held: 1, attendees: 1, completed: 1 })
  assert.ok(!organization.modules.some(row => row.moduleId === moduleIds.foundations), 'Tracks are not Modules')
  log('Tracking: John sees only his sessions; Super Admin sees organization with Track filter')

  // Export.
  const csvExport = await exportAs(`format=csv&track=${moduleIds.foundations}`)
  assert.equal(csvExport.status, 200)
  assert.match(csvExport.type, /text\/csv/)
  const learnerLine = csvExport.text.split('\r\n').find(line => line.includes(people.learner.email))
  assert.ok(learnerLine && learnerLine.includes('John Tan; Sarah Lim') && learnerLine.includes('qr_attendance') && learnerLine.includes('HG101'))
  const jsonExport = await exportAs(`format=json&module=${moduleIds.HG102}`)
  assert.equal(JSON.parse(jsonExport.text).rows.length, 0, 'Module filter applies')
  const audit = await ok(service.from('activity_logs').select('metadata').eq('user_id', people.super.id).eq('event', 'report_exported'))
  assert.equal(audit.length, 2, 'exports are audited')
  const summary = await action(analytics.getAdminAnalytics())
  assert.ok(summary.uniqueCompletions >= 1 && summary.teachingActivity.some(row => row.adminName === 'Sarah Lim'))
  log('CSV/JSON export respects filters, includes provenance, is audited; analytics credit session teachers')

  // Revocation keeps history.
  await action(grants.setAdminGrant({ userId: people.sarah.id, enabled: false, moduleId: moduleIds.HG101 }))
  await login(people.learner)
  const after = await action(learner.getLearnerDashboardData())
  assert.deepEqual([...after.completed.find(row => row.id === moduleIds.HG101).provenance.teachers].sort(), ['John Tan', 'Sarah Lim'])
  log('Revoking Sarah\'s grant does not change historical provenance')

  // Account provisioning (no emails sent here).
  await login(people.john)
  assert.equal((await accounts.importUsersFromCsv('email,full_name\nx@phase3.invalid,X Person', false)).success, false, 'manage_users required')
  await login(people.super)
  const imported = await action(accounts.importUsersFromCsv(
    `email,full_name,role\nnew1-${run}@phase3.invalid,New Person,learner\nnot-an-email,Bad Row,learner\nnew1-${run}@phase3.invalid,Again,learner\n${people.john.email},John Again,admin\n`, false))
  assert.equal(imported.created, 1)
  assert.deepEqual([...imported.rows.map(row => row.status)], ['created', 'invalid', 'duplicate', 'exists'])
  const createdAccount = await ok(service.from('users').select('id, role').eq('email', `new1-${run}@phase3.invalid`).single())
  people.imported = { id: createdAccount.id }
  assert.equal(createdAccount.role, 'user')
  log('CSV import validated every row (created / invalid / duplicate / exists) without passwords')

  console.log('PASS: Phase 3 permissions, hosting vs teaching, session visibility, learner journey/provenance, tracking scope, export and provisioning.')
} finally {
  // Include accounts created by the CSV import even if the run failed midway.
  const imported = await service.from('users').select('id').like('email', `%-${run}@phase3.invalid`)
  for (const row of imported.data || []) if (!Object.values(people).some(person => person.id === row.id)) people[`import-${row.id}`] = { id: row.id }
  const ids = Object.values(people).map(person => person.id)
  if (ids.length) {
    await service.from('learner_progress').delete().in('learner_id', ids)
    await service.from('activity_logs').delete().in('user_id', ids)
  }
  if (sessionIds.length) await service.from('curriculum_sessions').delete().in('id', sessionIds)
  if (ids.length) {
    await service.from('admin_permissions').delete().in('user_id', ids)
    await service.from('module_teaching_permissions').delete().in('user_id', ids)
  }
  const moduleList = Object.values(moduleIds)
  if (moduleList.length) {
    await service.from('modules').delete().in('id', moduleList.filter(id => id !== moduleIds.foundations && id !== moduleIds.discipleship))
    await service.from('modules').delete().in('id', [moduleIds.foundations, moduleIds.discipleship].filter(Boolean))
  }
  if (people.super) await service.from('users').update({ role: 'user' }).eq('id', people.super.id)
  for (const id of ids) await service.auth.admin.deleteUser(id)
  console.log('Workflow fixtures removed.')
}
