import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const p0Migration = read('supabase/migrations/20260823000000_security_p0_authorization.sql')
const rlsMigration = read('supabase/migrations/20260823001000_database_truth_rls_matrix.sql')
const sessionTeacherCandidates = read('supabase/migrations/20260928092900_phase3_curriculum_hierarchy.sql')
const nextConfig = read('next.config.ts')
const progressActions = read('src/lib/actions/progress.actions.ts')
const profileActions = read('src/lib/actions/profile.actions.ts')
const sessionsActions = read('src/lib/actions/sessions.actions.ts')
const phase2Migration = read('supabase/migrations/20260927150100_phase2_curriculum_sessions.sql')
const authActions = read('src/lib/actions/auth.actions.ts')
const signedUrlRoute = read('src/app/api/storage/signed-url/route.ts')
const cronRoute = read('src/app/api/cron/reminders/route.ts')
const learnerModulePage = read('src/app/learner/modules/[id]/page.tsx')

test('users RLS uses column grants so learners cannot update privileged profile fields', () => {
  assert.match(p0Migration, /REVOKE UPDATE ON public\.users FROM authenticated;/)
  assert.match(p0Migration, /GRANT UPDATE \(full_name, phone, avatar_url\) ON public\.users TO authenticated;/)
  assert.doesNotMatch(p0Migration, /GRANT UPDATE \([^)]*role/i)
  assert.doesNotMatch(p0Migration, /GRANT UPDATE \([^)]*is_active/i)
  assert.doesNotMatch(p0Migration, /GRANT UPDATE \([^)]*deleted_at/i)
  assert.doesNotMatch(p0Migration, /GRANT UPDATE \([^)]*email/i)
})

test('auth trigger ignores user-supplied role metadata', () => {
  assert.match(p0Migration, /INSERT INTO public\.users \(id, email, full_name, role\)/)
  assert.match(p0Migration, /'learner'/)
  assert.doesNotMatch(p0Migration, /raw_user_meta_data->>'role'/)
})

test('teacher selection lists only existing active teachers and never promotes selected users', () => {
  // Phase 3: session teacher candidates come from list_session_teacher_candidates.
  const candidates = sessionTeacherCandidates.slice(sessionTeacherCandidates.indexOf('FUNCTION public.list_session_teacher_candidates'))
  assert.match(candidates, /u\.is_active AND u\.deleted_at IS NULL/)
  assert.match(candidates, /u\.role = 'super_admin' OR \(u\.role = 'admin' AND EXISTS/)
  assert.doesNotMatch(candidates, /UPDATE public\.users/)
  assert.match(nextConfig, /source: '\/teacher\/:path\*', destination: '\/admin'/, 'legacy teacher routes redirect')
})

test('progress completion is restricted to assigned teacher or admin', () => {
  // Authorization, write and audit happen atomically in set_module_completion.
  assert.match(progressActions, /rpc\('set_module_completion'/)
  assert.match(phase2Migration, /CREATE FUNCTION public\.set_module_completion[\s\S]*public\.is_assigned_teacher\(target_learner_id\)[\s\S]*'manual_admin'/)
  assert.doesNotMatch(progressActions, /learnerId === user\.id \|\| caller\?\.role === 'admin' \|\| caller\?\.role === 'teacher'/)
  assert.match(learnerModulePage, /currentStatus = progressData\?\.status \|\| 'not_started'/)
  assert.match(learnerModulePage, /readOnly/)
})

test('profile detail action requires self, assigned teacher, or admin authorization', () => {
  assert.match(profileActions, /requireSelfOrAssignedTeacherOrAdmin\(parsedUserId\.data\)/)
  assert.match(profileActions, /\.eq\('is_active', true\)|!userData\.is_active/)
  assert.match(profileActions, /userData\.deleted_at/)
})

test('events enforce event-manager authorization for privileged mutations', () => {
  for (const rpc of ['update_curriculum_session', 'close_curriculum_session', 'issue_session_qr_token',
    'revoke_session_qr_tokens', 'add_session_attendees']) {
    assert.match(sessionsActions, new RegExp(`requireSessionManager\\(parsedSessionId\\)[\\s\\S]*?rpc\\('${rpc}'`))
  }
  assert.match(phase2Migration, /One or more learners are not eligible/)
  assert.match(phase2Migration, /role = 'user' AND is_active AND deleted_at IS NULL/)
  assert.match(sessionsActions, /requireActiveUser/)
})

test('storage signed URL endpoint validates module-version ownership of paths', () => {
  assert.match(signedUrlRoute, /path\.includes\('\.\.'\)/)
  assert.match(signedUrlRoute, /path\.startsWith\('modules\/'\)/)
  assert.match(signedUrlRoute, /\.from\('module_versions'\)/)
  assert.match(signedUrlRoute, /\.eq\('storage_path', path\)/)
  assert.match(signedUrlRoute, /rpc\('can_access_module_notes'/)
  assert.doesNotMatch(signedUrlRoute, /createAdminClient/)
})

test('cron endpoint fails closed without CRON_SECRET', () => {
  assert.match(cronRoute, /if \(!cronSecret\)/)
  assert.match(cronRoute, /timingSafeEqual/)
  assert.match(cronRoute, /status: 503/)
})

test('RLS matrix migration covers every application table and storage boundary', () => {
  for (const table of [
    'users',
    'learner_profiles',
    'teacher_assignments',
    'modules',
    'module_versions',
    'learner_progress',
    'activity_logs',
    'whatsapp_logs',
    'events',
    'event_attendances',
    'categories',
  ]) {
    assert.match(rlsMigration, new RegExp(`public\\.${table}`))
  }

  assert.match(rlsMigration, /CREATE POLICY "storage: study notes read accessible current version"/)
  assert.match(rlsMigration, /CREATE POLICY "avatars: authenticated insert own folder"/)
})

test('activity logging uses constrained RPC instead of arbitrary direct inserts', () => {
  const activityActions = read('src/lib/actions/activity.actions.ts')
  assert.match(rlsMigration, /CREATE OR REPLACE FUNCTION public\.log_activity_for_user/)
  assert.match(rlsMigration, /not authorized to log activity for target user/)
  assert.match(activityActions, /log_activity_for_user/)
  assert.match(activityActions, /supabase\.rpc\.bind\(supabase\)/)
  assert.doesNotMatch(activityActions, /\.from\('activity_logs'\)\.insert/)
})

test('database invariants are declared in migrations', () => {
  const allMigrations = p0Migration + '\n' + rlsMigration + '\n' + read('supabase/migrations/20260101000006_create_learner_progress.sql') + '\n' + read('supabase/migrations/20260622230200_create_events.sql') + '\n' + read('supabase/migrations/20260101000001_create_users.sql')
  assert.match(allMigrations, /UNIQUE \(learner_id, module_id\)|UNIQUE\(learner_id, module_id\)/)
  assert.match(allMigrations, /UNIQUE\(event_id, learner_id\)|UNIQUE \(event_id, learner_id\)/)
  assert.match(allMigrations, /CHECK \(role IN \('admin', 'teacher', 'learner'\)\)/)
  assert.match(allMigrations, /teacher_assignments\.teacher_id must reference an active teacher|validate_teacher_reference/)
  assert.match(rlsMigration, /idx_module_versions_one_current_per_language/)
})
