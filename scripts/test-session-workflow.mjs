// Phase 2 local workflow: real Supabase Auth/PostgREST/Storage, the actual
// server-action and route sources, and RLS. Only Next's cookie/cache plumbing is
// substituted. No cloud URL is accepted.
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
  }).outputText, { exports, require: localRequire, process, console, URL, Date, setTimeout, clearTimeout, Request, Response }, { filename: path })
  return exports
}
const auth = load('src/lib/actions/auth.actions.ts')
const grants = load('src/lib/actions/permissions.actions.ts')
const sessions = load('src/lib/actions/sessions.actions.ts')
const signedUrl = load('src/app/api/storage/signed-url/route.ts')
const password = 'LocalWorkflow9!'
const run = crypto.randomUUID()
const accounts = []
const moduleIds = []
const sessionIds = []
let trackId
let notePath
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
async function login(account) {
  currentClient = createClient(settings.API_URL, settings.ANON_KEY, options)
  await ok(currentClient.auth.signInWithPassword({ email: account.email, password }))
}
async function noteUrl() {
  const response = await signedUrl.GET(new Request('http://localhost/api/storage/signed-url?path=' + encodeURIComponent(notePath)))
  return { status: response.status, body: await response.json() }
}
const tokenFrom = issued => issued.checkInPath.replace('/check-in/', '')
const inHour = offset => new Date(Date.now() + offset * 3600_000).toISOString()

try {
  const existing = await ok(service.from('users').select('id').eq('role', 'super_admin').eq('is_active', true).is('deleted_at', null))
  assert.ok(existing.length, 'Seed an existing Super Admin before running this local test')
  for (const label of ['super', 'admin', 'learner', 'walkin']) {
    const email = `${label}-${run}@session-workflow.invalid`
    const data = await ok(service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Workflow ${label}` } }))
    accounts.push({ id: data.user.id, email })
  }
  const [superAdmin, admin, learner, walkin] = accounts
  await ok(service.from('users').update({ role: 'super_admin' }).eq('id', superAdmin.id))
  // Phase 3: Modules live inside a Track; grants and sessions target Modules.
  const [track] = await ok(service.from('modules').insert({ title: `Foundations ${run}`, is_published: true, created_by: superAdmin.id }).select('id'))
  trackId = track.id
  const modules = await ok(service.from('modules').insert([
    { title: `Salvation ${run}`, module_code: 'HG101', parent_id: track.id, is_published: true, created_by: superAdmin.id },
    { title: `Other ${run}`, module_code: 'HG102', parent_id: track.id, is_published: true, created_by: superAdmin.id },
  ]).select('id'))
  moduleIds.push(...modules.map(row => row.id))
  notePath = `modules/${moduleIds[0]}/en/1/workflow-${run}.pdf`
  await ok(service.storage.from('study-notes').upload(notePath, new Blob(['%PDF-1.4 workflow'], { type: 'application/pdf' })))
  await ok(service.from('module_versions').insert({ module_id: moduleIds[0], version: 1, storage_path: notePath, file_name: 'notes.pdf', is_current: true, language: 'en' }))

  // Super Admin signs in, promotes and grants the Admin.
  await login(superAdmin)
  await action(auth.updateUserRole({ userId: admin.id, role: 'admin' }))
  await action(grants.setAdminGrant({ userId: admin.id, permission: 'manage_sessions', enabled: true }))
  await action(grants.setAdminGrant({ userId: admin.id, moduleId: moduleIds[0], enabled: true }))
  log('Super Admin granted manage_sessions + HG101 teaching')

  // Admin creates a session; the teacher list is limited to permitted Admins.
  await login(admin)
  const candidates = await action(sessions.getSessionTeacherCandidates(moduleIds[0]))
  assert.ok(candidates.some(candidate => candidate.id === admin.id))
  assert.ok(!candidates.some(candidate => candidate.id === learner.id))
  assert.equal((await sessions.getSessionTeacherCandidates(moduleIds[1])).success, false)
  const input = { title: `Foundations Class ${run}`, startsAt: inHour(-0.2), endsAt: inHour(1.5), teacherIds: [admin.id] }
  assert.equal((await sessions.createSession(moduleIds[1], input)).success, false, 'unteachable module denied')
  assert.equal((await sessions.createSession(moduleIds[0], { ...input, teacherIds: [learner.id] })).success, false, 'learner as teacher denied')
  const { sessionId } = await action(sessions.createSession(moduleIds[0], input))
  sessionIds.push(sessionId)
  assert.ok((await sessions.listSessions()).some(session => session.id === sessionId))
  log('Admin created curriculum session (unteachable module and learner-teacher rejected)')

  const issued = await action(sessions.issueSessionQr(sessionId))
  const token = tokenFrom(issued)
  assert.match(issued.checkInPath, /^\/check-in\/[A-Za-z0-9_-]{43}$/)
  assert.ok(!issued.checkInPath.includes(sessionId), 'QR does not contain the session id')
  log('Admin generated QR')

  // Learner: notes locked, scan completes, notes unlock.
  await login(learner)
  assert.equal((await noteUrl()).status, 403, 'signed URL refused before completion')
  assert.ok((await currentClient.storage.from('study-notes').createSignedUrl(notePath, 60)).error, 'direct storage signing refused before completion')
  assert.equal((await sessions.scanSessionQr(sessionId)).result, 'invalid_token', 'session id is not a credential')
  const scan = await sessions.scanSessionQr(token)
  assert.equal(scan.ok, true)
  assert.equal(scan.data.result, 'completed')
  assert.equal(scan.data.module.moduleCode, 'HG101')
  assert.deepEqual([...scan.data.teachers], ['Workflow admin'])
  assert.equal(scan.data.notesUnlocked, true)
  log('Learner scanned QR → completed')

  const attendance = await ok(currentClient.from('session_attendances').select('attendance_method, completion_granted_at').eq('learner_id', learner.id))
  assert.equal(attendance.length, 1)
  assert.equal(attendance[0].attendance_method, 'qr')
  const progress = await ok(currentClient.from('learner_progress').select('status, completion_method, source_session_id, completed_at').eq('learner_id', learner.id).eq('module_id', moduleIds[0]).single())
  assert.deepEqual({ status: progress.status, method: progress.completion_method, source: progress.source_session_id },
    { status: 'completed', method: 'qr_attendance', source: sessionId })
  assert.equal(progress.completed_at, attendance[0].completion_granted_at)
  const audit = await ok(service.from('activity_logs').select('event, metadata').eq('user_id', learner.id).in('event', ['session_attendance_recorded', 'module_completed']))
  assert.equal(audit.filter(row => row.event === 'session_attendance_recorded').length, 1)
  assert.equal(audit.filter(row => row.event === 'module_completed' && row.metadata.completion_method === 'qr_attendance' && row.metadata.session_id === sessionId).length, 1)
  assert.ok(!JSON.stringify(audit).includes(token), 'audit never stores the raw token')
  const profile = await ok(service.from('learner_profiles').select('cohort_label').eq('user_id', learner.id).maybeSingle())
  assert.equal(profile?.cohort_label ?? null, null, 'cohort unchanged by session attendance')
  log('Attendance, completion provenance and audit verified; cohort untouched')

  const notes = await noteUrl()
  assert.equal(notes.status, 200, notes.body.error)
  assert.equal((await fetch(notes.body.url)).status, 200, 'signed URL downloads the note')
  log('Study notes accessible after completion')

  const duplicate = await sessions.scanSessionQr(token)
  assert.equal(duplicate.ok && duplicate.data.result, 'already_attended')
  assert.equal((await ok(service.from('session_attendances').select('id').eq('learner_id', learner.id))).length, 1)
  assert.equal((await ok(service.from('activity_logs').select('id').eq('user_id', learner.id).eq('event', 'module_completed'))).length, 1)
  log('Duplicate scan idempotent: no duplicate attendance or completion')

  // Manual attendee picker works for the session Admin without legacy assignments.
  await login(admin)
  assert.equal((await ok(service.from('teacher_assignments').select('id').eq('teacher_id', admin.id))).length, 0)
  const candidates2 = await sessions.getAttendanceCandidates(sessionId)
  assert.ok(candidates2.some(candidate => candidate.id === walkin.id && candidate.email), 'picker lists the learner')
  assert.ok(!candidates2.some(candidate => candidate.id === learner.id), 'picker hides existing attendees')
  assert.equal((await action(sessions.addSessionAttendees(sessionId, [walkin.id]))).added, 1)
  const manualRow = await ok(service.from('session_attendances').select('attendance_method, scanned_at, manual_recorded_at').eq('learner_id', walkin.id).single())
  assert.deepEqual([manualRow.attendance_method, manualRow.scanned_at], ['manual', null])
  log('Session Admin used the attendee picker without a legacy teacher assignment')

  // The same QR still works for another learner, and the manual row does not block completion.
  await login(walkin)
  const walkinScan = await sessions.scanSessionQr(token)
  assert.equal(walkinScan.ok && walkinScan.data.result, 'completed')
  const upgraded = await ok(service.from('session_attendances').select('attendance_method, scanned_at, manual_recorded_at, completion_granted_at').eq('learner_id', walkin.id).single())
  assert.equal(upgraded.attendance_method, 'qr')
  assert.equal(upgraded.manual_recorded_at, manualRow.manual_recorded_at, 'manual time preserved')
  assert.ok(upgraded.scanned_at && upgraded.completion_granted_at)
  assert.equal((await ok(service.from('learner_progress').select('completion_method').eq('learner_id', walkin.id).single())).completion_method, 'qr_attendance')
  log('Manually recorded learner completed by first QR scan of the shared QR')

  // Admin revokes; further scans are rejected.
  await login(admin)
  const details = await sessions.getSessionDetails(sessionId)
  assert.equal(details.attendeeCount, 2)
  assert.equal(details.completionCount, 2)
  assert.ok(details.attendees.every(attendee => attendee.moduleStatus === 'completed'))
  assert.equal(details.attendees.find(attendee => attendee.learnerId === walkin.id).manualRecordedAt, manualRow.manual_recorded_at)
  assert.equal((await action(sessions.revokeSessionQr(sessionId))).revoked, 1)
  await login(learner)
  assert.deepEqual({ ...await sessions.scanSessionQr(token) }, { ok: false, result: 'revoked_token' })
  log('QR revoked → further scans rejected')

  // Super Admin removes the teaching grant: new sessions for that module denied.
  await login(superAdmin)
  await action(grants.setAdminGrant({ userId: admin.id, moduleId: moduleIds[0], enabled: false }))
  await login(admin)
  const afterRevoke = await sessions.createSession(moduleIds[0], { ...input, title: 'After revoke' })
  assert.equal(afterRevoke.success, false)
  assert.match(afterRevoke.error, /teaching permission/i)
  // Phase 3: a listed session teacher keeps read-only visibility; management is revoked.
  assert.equal((await sessions.getSessionDetails(sessionId))?.canManage ?? false, false, 'revoked Admin can no longer manage the session')
  assert.equal((await sessions.issueSessionQr(sessionId)).success, false)
  assert.equal((await noteUrl()).status, 403, 'revoked Admin loses teaching access to notes')
  log('Teaching grant revoked → Admin cannot create/manage sessions for the module')

  // Super Admin can still manage and cancel; cancellation is audited.
  await login(superAdmin)
  await action(sessions.closeSession(sessionId, 'cancelled'))
  const cancelled = await ok(service.from('activity_logs').select('id').eq('event', 'session_cancelled').eq('entity_id', sessionId))
  assert.equal(cancelled.length, 1)
  assert.equal((await noteUrl()).status, 200, 'Super Admin can access notes')
  const events = (await ok(service.from('activity_logs').select('event').eq('entity_id', sessionId))).map(row => row.event).sort()
  assert.deepEqual(events, ['session_cancelled', 'session_created', 'session_qr_generated', 'session_qr_revoked'])
  log('Super Admin cancelled session; session audit trail complete')

  console.log('PASS: Super Admin grants → Admin session → QR → learner scan → attendance + completion + audit → notes unlocked → duplicate idempotent → QR revoked → teaching revocation enforced.')
} finally {
  const ids = accounts.map(account => account.id)
  if (ids.length) {
    await ok(service.from('learner_progress').delete().in('learner_id', ids))
    await ok(service.from('activity_logs').delete().in('user_id', ids))
  }
  if (sessionIds.length) await ok(service.from('curriculum_sessions').delete().in('id', sessionIds))
  if (ids.length) {
    await ok(service.from('admin_permissions').delete().in('user_id', ids))
    await ok(service.from('module_teaching_permissions').delete().in('user_id', ids))
  }
  if (notePath) await service.storage.from('study-notes').remove([notePath])
  if (moduleIds.length) await ok(service.from('modules').delete().in('id', moduleIds))
  if (trackId) await ok(service.from('modules').delete().eq('id', trackId))
  if (ids.length) await ok(service.from('users').update({ role: 'user' }).eq('id', ids[0]))
  for (const account of accounts.reverse()) await ok(service.auth.admin.deleteUser(account.id))
  console.log('Workflow fixtures removed.')
}
