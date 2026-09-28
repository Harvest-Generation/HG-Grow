// Exhaustive permission matrix against the real local stack: every combination
// of the six Admin permissions x HG101 teaching grant (128 cases), calling the
// protected actions/APIs directly (no UI), and comparing with the expected rule.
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
    if (name === 'next/navigation') return { redirect() { throw Error('Unexpected redirect') }, notFound() { throw Error('NOT_FOUND') } }
    if (name.startsWith('@/')) return load(resolve('src', name.slice(2)) + '.ts')
    if (name.startsWith('.')) return load(resolve(dirname(path), name) + '.ts')
    return nativeRequire(name)
  }
  const quiet = { ...console, error() {}, warn() {} }
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: localRequire, process, console: quiet, URL, Date, Map, Set, Intl, JSON, setTimeout, clearTimeout, Request, Response, Buffer }, { filename: path })
  return exports
}
const grants = load('src/lib/actions/permissions.actions.ts')
const sessions = load('src/lib/actions/sessions.actions.ts')
const tracking = load('src/lib/actions/tracking.actions.ts')
const analytics = load('src/lib/actions/analytics.actions.ts')
const accounts = load('src/lib/actions/auth.actions.ts')
const modules = load('src/lib/actions/modules.ts')
const progress = load('src/lib/actions/progress.actions.ts')
const filters = load('src/lib/reporting/filters.ts')
const exportRoute = load('src/app/api/reports/completions/route.ts')
const signedUrl = load('src/app/api/storage/signed-url/route.ts')

const PERMISSIONS = ['manage_sessions', 'view_session_tracking', 'view_analytics', 'export_analytics', 'manage_curriculum', 'manage_users']
const password = 'MatrixCheck9!'
const run = crypto.randomUUID().slice(0, 8)
const people = {}
const ids = { modules: [], sessions: [] }
let notePath
async function ok(query) {
  const result = await query
  assert.equal(result.error, null, result.error?.message)
  return result.data
}
async function login(person) {
  currentClient = createClient(settings.API_URL, settings.ANON_KEY, options)
  await ok(currentClient.auth.signInWithPassword({ email: person.email, password }))
}
const inHour = offset => new Date(Date.now() + offset * 3600_000).toISOString()

try {
  for (const [key, role] of [['super', 'super_admin'], ['admin', 'admin'], ['learner', 'user']]) {
    const email = `matrix-${key}-${run}@matrix.invalid`
    const data = await ok(service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Matrix ${key}` } }))
    people[key] = { id: data.user.id, email }
    if (role !== 'user') await ok(service.from('users').update({ role }).eq('id', data.user.id))
  }
  const [track] = await ok(service.from('modules').insert({ title: `Matrix Track ${run}`, is_published: true }).select('id'))
  const [hg101] = await ok(service.from('modules').insert({ title: `Matrix HG101 ${run}`, module_code: 'MX101', parent_id: track.id, is_published: true }).select('id'))
  ids.modules.push(hg101.id, track.id)
  notePath = `modules/${hg101.id}/en/1/matrix-${run}.pdf`
  await ok(service.storage.from('study-notes').upload(notePath, new Blob(['%PDF-1.4'], { type: 'application/pdf' })))
  await ok(service.from('module_versions').insert({ module_id: hg101.id, version: 1, storage_path: notePath, file_name: 'n.pdf', is_current: true, language: 'en' }))

  // Fixtures: a session the Admin teaches (created by the Super Admin) and one they don't.
  await ok(service.from('module_teaching_permissions').insert({ user_id: people.admin.id, module_id: hg101.id, granted_by: people.super.id }))
  await login(people.super)
  const own = await ok(currentClient.rpc('create_curriculum_session', { target_module_id: hg101.id, session_title: 'Taught', session_starts_at: inHour(-0.2), session_ends_at: inHour(2), teacher_ids: [people.super.id, people.admin.id] }))
  const foreign = await ok(currentClient.rpc('create_curriculum_session', { target_module_id: hg101.id, session_title: 'Foreign', session_starts_at: inHour(-0.2), session_ends_at: inHour(2), teacher_ids: [people.super.id] }))
  ids.sessions.push(own, foreign)
  const [{ token }] = await ok(currentClient.rpc('issue_session_qr_token', { target_session_id: own }))
  await login(people.learner)
  assert.equal((await ok(currentClient.rpc('scan_session_qr', { qr_token: token }))).result, 'completed')
  // Reset to not completed so manual completion can be exercised repeatedly.
  await ok(service.from('learner_progress').update({ status: 'in_progress', completed_at: null, completion_method: null, source_session_id: null }).eq('learner_id', people.learner.id))

  const sessionInput = { title: 'Matrix hosted', startsAt: inHour(24), endsAt: inHour(25), teacherIds: [people.admin.id] }
  const checks = {
    'create session (HG101)': [async () => {
      const result = await sessions.createSession(hg101.id, sessionInput)
      if (result.success) ids.sessions.push(result.data.sessionId)
      return result.success
    }, p => p.manage_sessions && p.teach],
    'list HG101 teacher candidates': [async () => (await sessions.getSessionTeacherCandidates(hg101.id)).success, p => p.manage_sessions && p.teach],
    'issue QR for a session they teach': [async () => (await sessions.issueSessionQr(own)).success, p => p.manage_sessions && p.teach],
    'issue QR for a session they do not teach': [async () => (await sessions.issueSessionQr(foreign)).success, () => false],
    'view a session they do not teach': [async () => (await sessions.getSessionDetails(foreign)) !== null, p => p.view_session_tracking],
    'view a session they teach': [async () => (await sessions.getSessionDetails(own)) !== null, () => true],
    'manage flag on a session they teach': [async () => (await sessions.getSessionDetails(own))?.canManage === true, p => p.manage_sessions && p.teach],
    'organization-wide tracking': [async () => (await tracking.getTrackingReport(filters.parseReportFilters({}))).data?.scope === 'organization', p => p.view_session_tracking],
    'analytics': [async () => (await analytics.getAdminAnalytics()).success, p => p.view_analytics],
    'completion export': [async () => (await exportRoute.GET(new Request('http://localhost/api/reports/completions?format=json'))).status === 200, p => p.view_analytics && p.export_analytics],
    'curriculum edit': [async () => (await modules.updateModule(hg101.id, { title: `Matrix HG101 ${run}` })).success, p => p.manage_curriculum],
    'learner import (validation only)': [async () => (await accounts.importUsersFromCsv('email,full_name\nnot-an-email,Nobody', false)).success, p => p.manage_users],
    'manual completion override for an attendee': [async () => {
      const result = await progress.markModuleComplete(people.learner.id, hg101.id)
      if (result.success) await progress.unmarkModuleComplete(people.learner.id, hg101.id)
      return result.success
    }, p => p.teach],
    'study-note signed URL': [async () => (await signedUrl.GET(new Request('http://localhost/api/storage/signed-url?path=' + encodeURIComponent(notePath)))).status === 200,
      p => p.teach || p.manage_curriculum],
    'grant a system permission': [async () => (await grants.setAdminGrant({ userId: people.admin.id, enabled: true, permission: 'view_analytics' })).success, () => false],
    'grant a teaching permission': [async () => (await grants.setAdminGrant({ userId: people.admin.id, enabled: true, moduleIds: [hg101.id] })).success, () => false],
  }

  await login(people.admin)
  let cases = 0
  const failures = []
  for (let mask = 0; mask < 128; mask++) {
    const granted = PERMISSIONS.filter((_, index) => mask & (1 << index))
    const teach = Boolean(mask & 64)
    await ok(service.from('admin_permissions').delete().eq('user_id', people.admin.id))
    await ok(service.from('module_teaching_permissions').delete().eq('user_id', people.admin.id))
    if (granted.length) await ok(service.from('admin_permissions').insert(granted.map(permission => ({ user_id: people.admin.id, permission, granted_by: people.super.id }))))
    if (teach) await ok(service.from('module_teaching_permissions').insert({ user_id: people.admin.id, module_id: hg101.id, granted_by: people.super.id }))
    const profile = Object.fromEntries(PERMISSIONS.map(permission => [permission, granted.includes(permission)]))
    profile.teach = teach
    for (const [name, [check, expected]] of Object.entries(checks)) {
      const actual = await check()
      cases++
      if (actual !== expected(profile)) failures.push(`${name} | ${granted.join('+') || 'none'}${teach ? ' +teach' : ''} | expected ${expected(profile)} got ${actual}`)
    }
  }
  // A Learner is denied every staff action regardless of anything else.
  await login(people.learner)
  for (const [name, [check]] of Object.entries(checks)) {
    if (name === 'view a session they teach' || name === 'manage flag on a session they teach') continue
    cases++
    if (await check()) failures.push(`${name} | learner | expected false got true`)
  }
  assert.deepEqual(failures, [], `\n${failures.join('\n')}`)
  console.log(`PASS: permission matrix — ${cases} checks across 128 Admin combinations + Learner, all as expected.`)
} finally {
  const everyone = Object.values(people).map(person => person.id)
  if (everyone.length) {
    await service.from('learner_progress').delete().in('learner_id', everyone)
    await service.from('activity_logs').delete().in('user_id', everyone)
  }
  if (ids.sessions.length) await service.from('curriculum_sessions').delete().in('id', ids.sessions)
  if (everyone.length) {
    await service.from('admin_permissions').delete().in('user_id', everyone)
    await service.from('module_teaching_permissions').delete().in('user_id', everyone)
  }
  if (notePath) await service.storage.from('study-notes').remove([notePath])
  for (const id of ids.modules) await service.from('modules').delete().eq('id', id)
  if (people.super) await service.from('users').update({ role: 'user' }).eq('id', people.super.id)
  for (const id of everyone) await service.auth.admin.deleteUser(id)
  console.log('Matrix fixtures removed.')
}
