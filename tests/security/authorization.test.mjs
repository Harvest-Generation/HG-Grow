import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'

const read = file => readFileSync(new URL(`../../src/lib/auth/${file}.ts`, import.meta.url), 'utf8')
function compile(source, dependencies) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => dependencies[name], Error })
  return exports
}
const roles = compile(read('roles'), {})
function authorization(role, { active = true, permissions = [], modules = [], assigned = true, sessionTaught = false } = {}) {
  const profile = { id: 'actor', email: 'actor@test.invalid', role, is_active: active, deleted_at: null }
  let serviceClients = 0
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'actor' } } }) },
    from(table) {
      const chain = {
        select() { return chain }, eq() { return chain },
        maybeSingle: async () => ({ data: table === 'users' ? profile : assigned ? { id: 'assignment' } : null }),
      }
      return chain
    },
    rpc: async (name, args) => name.startsWith('is_session_teacher_')
      ? { data: active && role === 'admin' && sessionTaught && (!args.target_module_id || modules.includes(args.target_module_id)), error: null }
      : ({ data: active && (role === 'super_admin' || (role === 'admin' &&
      (name === 'has_admin_permission' ? permissions.includes(args.requested_permission) : modules.includes(args.target_module_id)))) }),
  }
  const api = compile(read('authorization'), {
    './roles': roles,
    '@/lib/supabase/server': { createServerClient: async () => client },
    '@/lib/supabase/admin': { createAdminClient: () => { serviceClients++; return client } },
  })
  return { api, serviceClients: () => serviceClients }
}

test('role homes preserve legacy URLs and display Learner', () => {
  assert.equal(roles.roleHome('user'), '/learner')
  // Phase 3 retired /teacher; Admins share the canonical /admin area (old URLs redirect).
  assert.equal(roles.roleHome('admin'), '/admin')
  assert.equal(roles.roleHome('super_admin'), '/admin')
  assert.equal(roles.ROLE_LABELS.user, 'Learner')
})
test('Learner is denied every administrative gate', async () => {
  const { api, serviceClients } = authorization('user')
  await assert.rejects(api.requireAdmin(), /Admin access required/)
  await assert.rejects(api.requireSuperAdmin(), /Admin access required/)
  await assert.rejects(api.requirePermission('manage_users'))
  await assert.rejects(api.requireModuleTeachingPermission('module'))
  assert.equal(serviceClients(), 0)
})
test('normal Admin passes role gate but cannot use Super Admin or ungranted permissions', async () => {
  const { api } = authorization('admin')
  await api.requireAdmin()
  await assert.rejects(api.requireSuperAdmin())
  for (const permission of roles.ADMIN_PERMISSIONS) await assert.rejects(api.requirePermission(permission))
})
test('Admin permissions are explicit and independent', async () => {
  const { api } = authorization('admin', { permissions: ['view_analytics'] })
  await api.requirePermission('view_analytics')
  await assert.rejects(api.requirePermission('export_analytics'))
  await assert.rejects(api.requirePermission('manage_users'))
})
test('module grant and learner assignment are both required to teach', async () => {
  const { api } = authorization('admin', { modules: ['allowed'] })
  await api.requireAssignedTeacherOrAdmin('learner', 'allowed')
  await assert.rejects(api.requireAssignedTeacherOrAdmin('learner', 'other'))
  const unassigned = authorization('admin', { modules: ['allowed'], assigned: false }).api
  await assert.rejects(unassigned.requireAssignedTeacherOrAdmin('learner', 'allowed'))
})
test('Super Admin implicitly has all administrative and teaching permissions', async () => {
  const { api } = authorization('super_admin')
  await api.requireSuperAdmin()
  for (const permission of roles.ADMIN_PERMISSIONS) await api.requirePermission(permission)
  await api.requireModuleTeachingPermission('any-module')
  await api.requireAssignedTeacherOrAdmin('any-learner', 'any-module')
})
test('inactive accounts fail before privileged clients are created', async () => {
  for (const role of ['user', 'admin', 'super_admin']) {
    const { api, serviceClients } = authorization(role, { active: false })
    await assert.rejects(api.requireSuperAdmin(), /inactive/)
    await assert.rejects(api.requirePermission('manage_users'), /inactive/)
    assert.equal(serviceClients(), 0)
  }
})

test('role migration uses a single CASE to avoid promoting former teachers twice', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20260927135348_phase1_scoped_roles.sql', import.meta.url), 'utf8')
  assert.match(sql, /UPDATE public\.users SET role = CASE role[\s\S]*WHEN 'learner' THEN 'user' WHEN 'teacher' THEN 'admin'[\s\S]*WHEN 'admin' THEN 'super_admin'/)
  assert.match(sql, /LOCK TABLE public\.users IN ACCESS EXCLUSIVE MODE/)
  assert.match(sql, /CHECK \(role IN \('user', 'admin', 'super_admin'\)\)/)
  assert.match(sql, /replace\(p\.qual, 'is_admin\(\)', 'is_super_admin\(\)'\)/)
  assert.doesNotMatch(sql, /raw_user_meta_data->>'role'/)
})

test('role-changing server action rejects Learners and normal Admins before service access', async () => {
  const source = readFileSync(new URL('../../src/lib/actions/auth.actions.ts', import.meta.url), 'utf8')
  for (const role of ['user', 'admin']) {
    let serviceCalls = 0
    const { api } = authorization(role)
    const actions = compile(source, {
      '@/lib/auth/authorization': api,
      '@/lib/supabase/server': {},
      '@/lib/supabase/admin': { createAdminClient: () => { serviceCalls++; throw new Error('unexpected service access') } },
      'next/navigation': {}, 'next/cache': {}, './activity.actions': {},
      '@/lib/schemas/user.schema': {}, '@/lib/schemas/auth.schemas': {},
    })
    const result = await actions.updateUserRole({ userId: 'target', role: 'super_admin' })
    assert.equal(result.success, false)
    assert.equal(serviceCalls, 0)
  }
})

test('session teachers are recognised without a legacy teacher assignment', async () => {
  const sessionTeacher = authorization('admin', { modules: ['allowed'], assigned: false, sessionTaught: true }).api
  await sessionTeacher.requireAssignedTeacherOrAdmin('learner', 'allowed')
  await sessionTeacher.requireAssignedTeacherOrAdmin('learner')
  await sessionTeacher.requireSelfOrAssignedTeacherOrAdmin('learner')
  await assert.rejects(sessionTeacher.requireAssignedTeacherOrAdmin('learner', 'other'), /teaching permission/)
  const unrelated = authorization('admin', { modules: ['allowed'], assigned: false }).api
  await assert.rejects(unrelated.requireAssignedTeacherOrAdmin('learner'), /Learner access denied/)
  const learner = authorization('user', { assigned: false, sessionTaught: true }).api
  await assert.rejects(learner.requireAssignedTeacherOrAdmin('learner'))
})
