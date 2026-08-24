import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const migration = read('supabase/migrations/20260824002000_transactional_domain_workflows.sql')
const eventsActions = read('src/lib/actions/events.actions.ts')
const modulesActions = read('src/lib/actions/modules.ts')
const progressActions = read('src/lib/actions/progress.actions.ts')
const reminderRoute = read('src/app/api/cron/reminders/route.ts')

test('event enrollment and bulk event enrollment are transactional RPCs', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.enroll_in_event_atomic/)
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.add_learners_to_event_atomic/)
  assert.match(migration, /ON CONFLICT \(event_id, learner_id\) DO NOTHING/)
  assert.match(migration, /ON CONFLICT \(learner_id, module_id\) DO UPDATE/)
  assert.match(migration, /FOR UPDATE/)
  assert.match(eventsActions, /enroll_in_event_atomic/)
  assert.match(eventsActions, /add_learners_to_event_atomic/)
  assert.doesNotMatch(eventsActions, /Promise\.all\(\[\s*adminClient\s*\.from\('event_attendances'\)/)
})

test('module creation, reorder, and version finalization use atomic RPCs and locks', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.create_module_atomic/)
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.reorder_modules_atomic/)
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.finalize_module_version_atomic/)
  assert.match(migration, /pg_advisory_xact_lock\(hashtext\('modules-order'\)/)
  assert.match(migration, /pg_advisory_xact_lock\(hashtext\('module-version'\)/)
  assert.match(migration, /REORDER_SCOPE_MISMATCH/)
  assert.match(migration, /UPDATE public\.module_versions\s+SET is_current = FALSE/)
  assert.match(modulesActions, /create_module_atomic/)
  assert.match(modulesActions, /reorder_modules_atomic/)
  assert.match(modulesActions, /finalize_module_version_atomic/)
  assert.doesNotMatch(modulesActions, /for \(let i = 0; i < moduleIds\.length; i\+\+\)/)
})

test('progress state transitions are explicit, idempotent RPCs with timestamp constraints', () => {
  for (const fn of [
    'start_module_atomic',
    'complete_module_atomic',
    'reopen_module_atomic',
    'save_reflection_atomic',
  ]) {
    assert.match(migration, new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}`))
    assert.match(progressActions, new RegExp(fn))
  }

  assert.match(migration, /learner_progress_timestamp_state_check CHECK/)
  assert.match(migration, /NOT VALID/)
  assert.match(migration, /ELSIF progress_row\.status = 'not_started'/)
  assert.match(migration, /ELSIF progress_row\.status <> 'completed'/)
  assert.match(migration, /ELSIF progress_row\.status = 'completed'/)
  assert.doesNotMatch(progressActions, /\.upsert\(\{\s*learner_id:[\s\S]*status: 'completed'/)
})

test('reminder delivery claims prevent duplicate sends and preserve retry state', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.reminder_deliveries/)
  assert.match(migration, /UNIQUE \(learner_progress_id, reminder_key\)/)
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.claim_due_module_reminders/)
  assert.match(migration, /ON CONFLICT \(learner_progress_id, reminder_key\) DO UPDATE/)
  assert.match(migration, /status = 'failed'/)
  assert.match(migration, /mark_reminder_sent/)
  assert.match(migration, /mark_reminder_failed/)
  assert.match(reminderRoute, /claim_due_module_reminders/)
  assert.match(reminderRoute, /mark_reminder_sent/)
  assert.match(reminderRoute, /mark_reminder_failed/)
  assert.doesNotMatch(reminderRoute, /\.update\(\{ last_reminded_at:/)
})

test('new security definer RPCs set search_path and are not anonymous', () => {
  const functionCount = (migration.match(/CREATE OR REPLACE FUNCTION public\./g) || []).length
  const searchPathCount = (migration.match(/SET search_path =/g) || []).length
  assert.ok(searchPathCount >= functionCount)

  for (const fn of [
    'enroll_in_event_atomic',
    'add_learners_to_event_atomic',
    'create_module_atomic',
    'reorder_modules_atomic',
    'finalize_module_version_atomic',
    'start_module_atomic',
    'complete_module_atomic',
    'reopen_module_atomic',
    'save_reflection_atomic',
    'claim_due_module_reminders',
  ]) {
    assert.match(migration, new RegExp(`REVOKE ALL ON FUNCTION public\\.${fn}`))
    assert.doesNotMatch(migration, new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${fn}[^;]+ TO anon`))
  }
})
