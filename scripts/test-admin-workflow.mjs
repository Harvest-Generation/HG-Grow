// Local integration test: real Auth/PostgREST, real server actions and RLS.
// Only Next's cookie/cache plumbing is substituted. No cloud URL is accepted.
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
  }).outputText, { exports, require: localRequire, process, console, URL, Date, setTimeout, clearTimeout }, { filename: path })
  return exports
}
const auth = load('src/lib/actions/auth.actions.ts')
const grants = load('src/lib/actions/permissions.actions.ts')
const sessions = load('src/lib/actions/sessions.actions.ts')
const progress = load('src/lib/actions/progress.actions.ts')
const password = 'LocalWorkflow9!'
const run = crypto.randomUUID()
const accounts = []
const moduleIds = []
let eventId
let trackId
const sessionInput = () => ({ title: `Workflow session ${run}`, startsAt: new Date(Date.now() - 600_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString(), teacherIds: [accounts[1].id] })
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
async function login(account) {
  currentClient = createClient(settings.API_URL, settings.ANON_KEY, options)
  await ok(currentClient.auth.signInWithPassword({ email: account.email, password }))
}
try {
  const existing = await ok(service.from('users').select('id').eq('role', 'super_admin').eq('is_active', true).is('deleted_at', null))
  assert.ok(existing.length, 'Seed an existing Super Admin before running this local test')
  for (const label of ['super', 'admin', 'learner']) {
    const email = `${label}-${run}@workflow.invalid`
    const data = await ok(service.auth.admin.createUser({ email, password, email_confirm: true }))
    accounts.push({ id: data.user.id, email })
  }
  const [superAdmin, admin, learner] = accounts
  await ok(service.from('users').update({ role: 'super_admin' }).eq('id', superAdmin.id))
  await login(superAdmin)
  await action(auth.updateUserRole({ userId: admin.id, role: 'admin' }))
  // Phase 3: Modules live inside a Track; grants and sessions target Modules.
  const [track] = await ok(service.from('modules').insert({ title: `Workflow track ${run}`, is_published: true, created_by: superAdmin.id }).select('id'))
  const modules = await ok(service.from('modules').insert([
    { title: `Workflow allowed ${run}`, parent_id: track.id, is_published: true, created_by: superAdmin.id },
    { title: `Workflow denied ${run}`, parent_id: track.id, is_published: true, created_by: superAdmin.id },
  ]).select('id'))
  moduleIds.push(...modules.map(row => row.id))
  trackId = track.id
  await action(grants.setAdminGrant({ userId: admin.id, permission: 'manage_sessions', enabled: true }))
  await action(grants.setAdminGrant({ userId: admin.id, moduleId: moduleIds[0], enabled: true }))
  await login(admin)
  assert.equal((await auth.updateUserRole({ userId: admin.id, role: 'super_admin' })).success, false)
  assert.equal((await grants.setAdminGrant({ userId: admin.id, permission: 'manage_users', enabled: true })).success, false)
  assert.equal((await grants.setAdminGrant({ userId: admin.id, moduleId: moduleIds[1], enabled: true })).success, false)
  assert.equal((await sessions.createSession(moduleIds[1], sessionInput())).success, false)
  eventId = (await action(sessions.createSession(moduleIds[0], sessionInput()))).sessionId
  // Enrollment: attendance recorded by the session manager (QR check-in is covered by test-session-workflow.mjs).
  assert.equal((await action(sessions.addSessionAttendees(eventId, [learner.id]))).added, 1)
  await login(learner)
  assert.equal((await progress.markModuleComplete(learner.id, moduleIds[0])).success, false)
  await login(admin)
  const details = await sessions.getSessionDetails(eventId)
  assert.ok(details?.attendees.some(row => row.learnerId === learner.id), 'Admin sees enrolled learner')
  await action(progress.markModuleComplete(learner.id, moduleIds[0]))
  const audit = await ok(service.from('activity_logs').select('id').eq('user_id', learner.id).eq('event', 'module_completed').eq('entity_id', moduleIds[0]))
  assert.equal(audit.length, 1, 'Completion activity is persisted')
  await login(learner)
  const completed = await ok(currentClient.from('learner_progress').select('status,marked_by').eq('learner_id', learner.id).eq('module_id', moduleIds[0]).single())
  assert.equal(completed.status, 'completed')
  assert.equal(completed.marked_by, admin.id)
  await login(superAdmin)
  await action(grants.setAdminGrant({ userId: admin.id, moduleId: moduleIds[0], enabled: false }))
  await login(admin)
  // Phase 3: a listed session teacher keeps read-only visibility; management is revoked.
  assert.equal((await sessions.getSessionDetails(eventId))?.canManage ?? false, false)
  assert.equal((await sessions.issueSessionQr(eventId)).success, false)
  assert.equal((await progress.unmarkModuleComplete(learner.id, moduleIds[0])).success, false)
  console.log('PASS: login → promotion/grants → scoped session → learner enrollment → Admin completion → learner verification → revocation. Self-escalation and unrelated module access denied.')
} finally {
  const ids = accounts.map(account => account.id)
  if (ids.length) {
    await ok(service.from('learner_progress').delete().in('learner_id', ids))
    await ok(service.from('activity_logs').delete().in('user_id', ids))
  }
  if (eventId) await ok(service.from('curriculum_sessions').delete().eq('id', eventId))
  if (ids.length) {
    await ok(service.from('admin_permissions').delete().in('user_id', ids))
    await ok(service.from('module_teaching_permissions').delete().in('user_id', ids))
  }
  if (moduleIds.length) await ok(service.from('modules').delete().in('id', moduleIds))
  if (trackId) await ok(service.from('modules').delete().eq('id', trackId))
  if (ids.length) await ok(service.from('users').update({ role: 'user' }).eq('id', ids[0]))
  for (const account of accounts.reverse()) await ok(service.auth.admin.deleteUser(account.id))
  console.log('Workflow fixtures removed.')
}
