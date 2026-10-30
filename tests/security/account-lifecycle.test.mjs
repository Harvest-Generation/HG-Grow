import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'

const source = readFileSync(new URL('../../src/lib/actions/auth.actions.ts', import.meta.url), 'utf8')

function actionsFor({ actorId = 'actor', role = 'super_admin', target = { id: 'target', role: 'user', is_active: true, deleted_at: null, removed_at: null }, canDelete = false } = {}) {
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
        or() { return chain },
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

  const legacy = actionsFor({ target: { id: 'target', role: 'user', is_active: false, deleted_at: '2026-01-01', removed_at: null } })
  assert.equal((await legacy.actions.reactivateUser('target')).success, true)
  assert.deepEqual(JSON.parse(JSON.stringify(legacy.calls().updates)), [{ is_active: true, deleted_at: null }])
})

test('signed-in active members must be deactivated before their record is removed', async () => {
  const context = actionsFor({ canDelete: false })
  const result = await context.actions.deleteAccountRecord('target')
  assert.equal(result.success, false)
  assert.match(result.error, /Deactivate this account/)
  assert.deepEqual(context.calls(), { deletes: 0, updates: [], checks: 1 })
})

test('signed-in Non-Active members are removed from the list while history stays linked', async () => {
  const context = actionsFor({
    canDelete: false,
    target: { id: 'target', role: 'user', is_active: false, deleted_at: null, removed_at: null },
  })
  assert.equal((await context.actions.deleteAccountRecord('target')).success, true)
  const { deletes, updates, checks } = context.calls()
  assert.equal(checks, 1)
  assert.equal(deletes, 0)
  assert.equal(updates.length, 1)
  assert.equal(updates[0].is_active, false)
  assert.equal(updates[0].deleted_at, updates[0].removed_at)
  assert.ok(updates[0].removed_at)
})

test('unused accounts without history are permanently deleted', async () => {
  const context = actionsFor({ canDelete: true })
  assert.equal((await context.actions.deleteAccountRecord('target')).success, true)
  assert.equal(context.calls().deletes, 1)
  assert.equal(context.calls().updates.length, 0)
})

test('no account action can target the actor', async () => {
  const context = actionsFor()
  for (const action of ['deactivateUser', 'reactivateUser', 'deleteAccountRecord']) {
    assert.equal((await context.actions[action]('actor')).success, false)
  }
  assert.deepEqual(context.calls(), { deletes: 0, updates: [], checks: 0 })
})
