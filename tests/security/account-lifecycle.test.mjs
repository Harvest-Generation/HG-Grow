import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'

const source = readFileSync(new URL('../../src/lib/actions/auth.actions.ts', import.meta.url), 'utf8')

function actionsFor({ actorId = 'actor', role = 'super_admin', target = { id: 'target', role: 'user', is_active: true, deleted_at: null }, canDelete = false } = {}) {
  let deletes = 0
  let updates = []
  let checks = 0
  const client = {
    auth: { admin: { deleteUser: async () => { deletes++; return { error: null } } } },
    from(table) {
      assert.equal(table, 'users')
      let update = null
      const chain = {
        select() { return chain },
        eq() { return chain },
        is() { return chain },
        update(value) { update = value; return chain },
        async maybeSingle() {
          if (update) {
            updates.push(update)
            return { data: { id: target.id }, error: null }
          }
          return { data: target, error: null }
        },
      }
      return chain
    },
    async rpc(name, args) {
      assert.equal(name, 'can_delete_unused_account')
      assert.equal(args.target_user_id, target.id)
      checks++
      return { data: canDelete, error: null }
    },
  }
  const exports = {}
  const dependencies = {
    '@/lib/auth/authorization': {
      requirePermission: async () => ({ admin: { id: actorId, role } }),
      requireSuperAdmin: async () => ({ admin: { id: actorId, role } }),
      actionError: (_err, fallback) => fallback,
    },
    '@/lib/supabase/admin': { createAdminClient: () => client },
    './activity.actions': { logEvent: async () => {} },
    'next/cache': { revalidatePath: () => {} },
  }
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => dependencies[name], console })
  return { actions: exports, calls: () => ({ deletes, updates, checks }) }
}

test('deactivation keeps the record and reactivation restores even legacy soft-deleted records', async () => {
  const active = actionsFor()
  assert.equal((await active.actions.deactivateUser('target')).success, true)
  assert.deepEqual(JSON.parse(JSON.stringify(active.calls().updates)), [{ is_active: false }])
  assert.equal(active.calls().deletes, 0)

  const legacy = actionsFor({ target: { id: 'target', role: 'user', is_active: false, deleted_at: '2026-01-01' } })
  assert.equal((await legacy.actions.reactivateUser('target')).success, true)
  assert.deepEqual(JSON.parse(JSON.stringify(legacy.calls().updates)), [{ is_active: true, deleted_at: null }])
})

test('permanent deletion requires the database history guard', async () => {
  const rejected = actionsFor({ canDelete: false })
  assert.equal((await rejected.actions.deleteUnusedUser('target')).success, false)
  assert.equal(rejected.calls().checks, 1)
  assert.equal(rejected.calls().deletes, 0)

  const allowed = actionsFor({ canDelete: true })
  assert.equal((await allowed.actions.deleteUnusedUser('target')).success, true)
  assert.equal(allowed.calls().deletes, 1)
})

test('no account action can target the actor', async () => {
  const context = actionsFor()
  for (const action of ['deactivateUser', 'reactivateUser', 'deleteUnusedUser']) {
    assert.equal((await context.actions[action]('actor')).success, false)
  }
  assert.deepEqual(context.calls(), { deletes: 0, updates: [], checks: 0 })
})
