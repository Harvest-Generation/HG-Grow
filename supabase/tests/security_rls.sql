BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS tests;
GRANT ALL ON SCHEMA tests TO public, postgres, authenticated, anon;
GRANT ALL ON SCHEMA extensions TO public, postgres, authenticated, anon;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA extensions TO public, postgres, authenticated, anon;
SELECT plan(20);

CREATE OR REPLACE FUNCTION tests.set_auth(test_user UUID)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', test_user::TEXT, TRUE);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', TRUE);
  SET LOCAL ROLE authenticated;
END;
$$;

CREATE OR REPLACE FUNCTION tests.clear_auth()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', TRUE);
  PERFORM set_config('request.jwt.claim.role', '', TRUE);
END;
$$;

GRANT ALL ON ALL FUNCTIONS IN SCHEMA tests TO public, postgres, authenticated, anon;

SELECT tests.clear_auth();

INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test', NOW(), '{"full_name":"Admin","role":"admin"}'),
  ('00000000-0000-4000-8000-000000000002', 'teacher@example.test', NOW(), '{"full_name":"Teacher"}'),
  ('00000000-0000-4000-8000-000000000003', 'teacher2@example.test', NOW(), '{"full_name":"Other Teacher"}'),
  ('00000000-0000-4000-8000-000000000004', 'learner@example.test', NOW(), '{"full_name":"Learner","role":"admin"}'),
  ('00000000-0000-4000-8000-000000000005', 'learner2@example.test', NOW(), '{"full_name":"Other Learner"}'),
  ('00000000-0000-4000-8000-000000000006', 'inactive@example.test', NOW(), '{"full_name":"Inactive"}')
ON CONFLICT (id) DO NOTHING;

UPDATE public.users SET role = 'super_admin' WHERE id = '00000000-0000-4000-8000-000000000001';
UPDATE public.users SET role = 'admin' WHERE id IN ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003');
UPDATE public.users SET is_active = FALSE, deleted_at = NOW() WHERE id = '00000000-0000-4000-8000-000000000006';

-- Phase 3: Modules live inside a Track (teaching grants/sessions target Modules).
INSERT INTO public.modules (id, title, is_published) VALUES ('100000ff-0000-4000-8000-000000000001','RLS Track',true);
INSERT INTO public.modules (id, parent_id, title, is_published, created_by)
VALUES ('10000000-0000-4000-8000-000000000001', '100000ff-0000-4000-8000-000000000001', 'Published Module', TRUE, '00000000-0000-4000-8000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.module_versions (id, module_id, version, storage_path, file_name, is_current, language)
VALUES ('11000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 1, 'modules/10000000-0000-4000-8000-000000000001/en/1/test.pdf', 'test.pdf', TRUE, 'en')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.teacher_assignments (teacher_id, learner_id, assigned_by, is_active)
VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', TRUE)
ON CONFLICT (teacher_id, learner_id) DO NOTHING;

INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by)
VALUES ('00000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001');
INSERT INTO public.admin_permissions (user_id, permission, granted_by)
VALUES ('00000000-0000-4000-8000-000000000002', 'manage_sessions', '00000000-0000-4000-8000-000000000001');

INSERT INTO public.learner_progress (learner_id, module_id, status, teacher_id, started_at)
VALUES ('00000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'in_progress', '00000000-0000-4000-8000-000000000002', NOW())
ON CONFLICT (learner_id, module_id) DO NOTHING;

INSERT INTO public.curriculum_sessions (id, title, module_id, created_by, starts_at, ends_at)
VALUES ('20000000-0000-4000-8000-000000000001', 'Open Event', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', NOW() - INTERVAL '10 minutes', NOW() + INTERVAL '1 day')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.session_teachers (session_id, admin_id, assigned_by)
VALUES ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001');

SELECT is(
  (SELECT role FROM public.users WHERE id = '00000000-0000-4000-8000-000000000004'),
  'user',
  'malicious signup metadata does not create admin'
);

SELECT tests.set_auth('00000000-0000-4000-8000-000000000004');
SELECT throws_ok(
  $$ UPDATE public.users SET role = 'super_admin' WHERE id = '00000000-0000-4000-8000-000000000004' $$,
  NULL,
  'learner cannot update own role'
);
SELECT throws_ok(
  $$ UPDATE public.users SET is_active = FALSE WHERE id = '00000000-0000-4000-8000-000000000004' $$,
  NULL,
  'learner cannot update own is_active'
);
SELECT throws_ok(
  $$ UPDATE public.users SET deleted_at = NOW() WHERE id = '00000000-0000-4000-8000-000000000004' $$,
  NULL,
  'learner cannot update own deleted_at'
);
UPDATE public.users SET full_name = 'Learner Updated', phone = '+6000000000', avatar_url = 'data:image/png;base64,ok'
WHERE id = '00000000-0000-4000-8000-000000000004';
SELECT is(
  (SELECT full_name FROM public.users WHERE id = '00000000-0000-4000-8000-000000000004'),
  'Learner Updated',
  'learner can update safe own profile fields'
);

SELECT throws_ok(
  $$ INSERT INTO public.teacher_assignments (teacher_id, learner_id) VALUES ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000004') $$,
  NULL,
  'learner cannot create teacher assignment to promote/select arbitrary learner'
);

SELECT is(
  (SELECT COUNT(*)::INT FROM public.users WHERE id = '00000000-0000-4000-8000-000000000005'),
  0,
  'learner cannot read arbitrary unrelated user'
);

SELECT is(
  (SELECT COUNT(*)::INT FROM public.session_attendances WHERE learner_id = '00000000-0000-4000-8000-000000000005'),
  0,
  'learner cannot read another learner attendance'
);

SELECT throws_ok(
  $$ INSERT INTO public.session_attendances (session_id, learner_id, attendance_method) VALUES ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'qr') $$,
  NULL,
  'learner cannot enroll another learner'
);

-- Self-enrolment now requires a valid QR token; direct inserts are denied.
SELECT throws_ok(
  $$ INSERT INTO public.session_attendances (session_id, learner_id, attendance_method) VALUES ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'qr') $$,
  NULL,
  'learner cannot self-enroll without a QR token'
);
SELECT is(public.scan_session_qr('20000000-0000-4000-8000-000000000001')->>'result', 'invalid_token', 'session id is not an enrolment credential');

SELECT throws_ok(
  $$ UPDATE public.learner_progress SET status = 'completed' WHERE learner_id = '00000000-0000-4000-8000-000000000004' $$,
  NULL,
  'learner cannot mark own progress completed through direct RLS'
);

SELECT tests.set_auth('00000000-0000-4000-8000-000000000003');
SELECT is(
  (SELECT COUNT(*)::INT FROM public.users WHERE id = '00000000-0000-4000-8000-000000000004'),
  0,
  'unrelated teacher cannot read learner'
);
SELECT throws_ok(
  $$ SELECT public.update_curriculum_session('20000000-0000-4000-8000-000000000001', 'Hijacked', NOW(), NOW() + INTERVAL '1 hour', ARRAY['00000000-0000-4000-8000-000000000003']::uuid[]) $$,
  '42501',
  NULL,
  'unrelated teacher cannot manage unrelated event'
);

SELECT tests.set_auth('00000000-0000-4000-8000-000000000002');
SELECT is(
  (SELECT COUNT(*)::INT FROM public.users WHERE id = '00000000-0000-4000-8000-000000000004'),
  1,
  'assigned teacher can read assigned learner'
);
SELECT lives_ok(
  $$ SELECT public.update_curriculum_session('20000000-0000-4000-8000-000000000001', 'Open Event Updated', NOW() - INTERVAL '10 minutes', NOW() + INTERVAL '1 day', ARRAY['00000000-0000-4000-8000-000000000002']::uuid[]) $$,
  'assigned teacher can manage assigned event'
);

SELECT throws_ok(
  $$ INSERT INTO public.teacher_assignments (teacher_id, learner_id) VALUES ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000004') $$,
  NULL,
  'teacher assignment rejects non-teacher target'
);

SELECT throws_ok(
  $$ INSERT INTO public.learner_progress (learner_id, module_id) VALUES ('00000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001') $$,
  NULL,
  'one progress row per learner/module'
);

SELECT tests.clear_auth();
INSERT INTO public.session_attendances (session_id, learner_id, attendance_method, scanned_at)
VALUES ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'qr', NOW());
SELECT throws_ok(
  $$ INSERT INTO public.session_attendances (session_id, learner_id, attendance_method, scanned_at) VALUES ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'qr', NOW()) $$,
  '23505',
  NULL,
  'one event attendance per learner/event'
);

SELECT tests.set_auth('00000000-0000-4000-8000-000000000006');
SELECT is(
  (SELECT COUNT(*)::INT FROM public.modules WHERE id = '10000000-0000-4000-8000-000000000001'),
  0,
  'inactive user cannot read published modules'
);

SELECT * FROM finish();
ROLLBACK;
