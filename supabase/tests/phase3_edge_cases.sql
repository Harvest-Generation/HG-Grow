BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- S Super Admin, M manager (manage_sessions + HG101), T teacher (HG101), L1/L2 learners.
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
 ('f4000000-0000-4000-8000-000000000001','ec-super@test.invalid',now(),'{"full_name":"EC Super"}'),
 ('f4000000-0000-4000-8000-000000000002','ec-manager@test.invalid',now(),'{"full_name":"EC Manager"}'),
 ('f4000000-0000-4000-8000-000000000003','ec-teacher@test.invalid',now(),'{"full_name":"EC Teacher"}'),
 ('f4000000-0000-4000-8000-000000000011','ec-l1@test.invalid',now(),'{"full_name":"EC L1"}'),
 ('f4000000-0000-4000-8000-000000000012','ec-l2@test.invalid',now(),'{"full_name":"EC L2"}');
UPDATE public.users SET role='super_admin' WHERE id='f4000000-0000-4000-8000-000000000001';
UPDATE public.users SET role='admin' WHERE id IN ('f4000000-0000-4000-8000-000000000002','f4000000-0000-4000-8000-000000000003');
INSERT INTO public.modules (id, parent_id, title, module_code, is_published) VALUES
 ('f4100000-0000-4000-8000-000000000001', NULL, 'EC Foundations', NULL, true);
INSERT INTO public.modules (id, parent_id, title, module_code, is_published) VALUES
 ('f4100000-0000-4000-8000-000000000101','f4100000-0000-4000-8000-000000000001','Salvation','HG101',true);
INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES
 ('f4000000-0000-4000-8000-000000000002','manage_sessions','f4000000-0000-4000-8000-000000000001');
INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by) VALUES
 ('f4000000-0000-4000-8000-000000000002','f4100000-0000-4000-8000-000000000101','f4000000-0000-4000-8000-000000000001'),
 ('f4000000-0000-4000-8000-000000000003','f4100000-0000-4000-8000-000000000101','f4000000-0000-4000-8000-000000000001');
-- Study notes: an old version, the current English version and a current Chinese version.
INSERT INTO public.module_versions (id, module_id, version, storage_path, file_name, is_current, language) VALUES
 ('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000101',1,'modules/f4100000-0000-4000-8000-000000000101/en/1/old.pdf','old.pdf',false,'en'),
 ('f4200000-0000-4000-8000-000000000002','f4100000-0000-4000-8000-000000000101',2,'modules/f4100000-0000-4000-8000-000000000101/en/2/current.pdf','current.pdf',true,'en'),
 ('f4200000-0000-4000-8000-000000000003','f4100000-0000-4000-8000-000000000101',1,'modules/f4100000-0000-4000-8000-000000000101/zh/1/current.pdf','current-zh.pdf',true,'zh');
INSERT INTO storage.objects (bucket_id, name) VALUES
 ('study-notes','modules/f4100000-0000-4000-8000-000000000101/en/1/old.pdf'),
 ('study-notes','modules/f4100000-0000-4000-8000-000000000101/en/2/current.pdf'),
 ('study-notes','modules/f4100000-0000-4000-8000-000000000101/zh/1/current.pdf'),
 ('study-notes','modules/f4100000-0000-4000-8000-000000000101/en/9/unregistered.pdf');

CREATE FUNCTION pg_temp.act(actor uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END $$;
CREATE FUNCTION pg_temp.readable(object_path text) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'study-notes' AND name = object_path) $$;
CREATE FUNCTION pg_temp.teachers() RETURNS jsonb LANGUAGE sql AS $$ SELECT public.get_my_completions()->0->'teachers' $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated;

-- Session crossing local midnight (UTC+8): 23:30 -> 01:30 next day.
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000002');
SELECT lives_ok($$SELECT set_config('ec.midnight', public.create_curriculum_session('f4100000-0000-4000-8000-000000000101','Late class',
  '2026-10-01 23:30+08','2026-10-02 01:30+08', ARRAY['f4000000-0000-4000-8000-000000000002']::uuid[])::text, true)$$,'A session may cross midnight');
SELECT is((SELECT ends_at - starts_at FROM public.curriculum_sessions WHERE id=current_setting('ec.midnight')::uuid),interval '2 hours',
  'Times are absolute instants; the window spans midnight correctly');

SELECT set_config('ec.session', public.create_curriculum_session('f4100000-0000-4000-8000-000000000101','HG101 Class',
  now()-interval '10 minutes', now()+interval '1 hour', ARRAY['f4000000-0000-4000-8000-000000000002','f4000000-0000-4000-8000-000000000003']::uuid[])::text, true);
SELECT set_config('ec.token', (SELECT token FROM public.issue_session_qr_token(current_setting('ec.session')::uuid)), true);

-- ------------------------------------------------------ notes security (before)
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000011');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/2/current.pdf'),'Uncompleted learner cannot read the current version path');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/zh/1/current.pdf'),'...nor another language');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/1/old.pdf'),'...nor an old version');

SELECT is(public.scan_session_qr(current_setting('ec.token'))->>'result','completed','Learner 1 completes by QR');

-- ------------------------------------------------------- notes security (after)
SELECT ok(pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/2/current.pdf'),'Completed learner reads the current version');
SELECT ok(pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/zh/1/current.pdf'),'Completed learner reads the current version in another language');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/1/old.pdf'),'Completed learner cannot read superseded versions');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/9/unregistered.pdf'),'Objects without a module version row are never readable');
RESET ROLE;
-- A new version is published after completion: access moves to the new current file.
UPDATE public.module_versions SET is_current=false WHERE id='f4200000-0000-4000-8000-000000000002';
INSERT INTO public.module_versions (id, module_id, version, storage_path, file_name, is_current, language) VALUES
 ('f4200000-0000-4000-8000-000000000004','f4100000-0000-4000-8000-000000000101',3,'modules/f4100000-0000-4000-8000-000000000101/en/3/new.pdf','new.pdf',true,'en');
INSERT INTO storage.objects (bucket_id, name) VALUES ('study-notes','modules/f4100000-0000-4000-8000-000000000101/en/3/new.pdf');
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000011');
SELECT ok(pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/3/new.pdf'),'Completion keeps access to newly published versions');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/2/current.pdf'),'The replaced version is no longer readable');
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000012');
SELECT ok(NOT pg_temp.readable('modules/f4100000-0000-4000-8000-000000000101/en/3/new.pdf'),'Uncompleted learner still cannot read the new version');

-- --------------------------------------------------------- session lifecycle
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000002');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('ec.session')::uuid,'HG101 Class',now()-interval '10 minutes',now()+interval '1 hour',
  ARRAY['f4000000-0000-4000-8000-000000000002']::uuid[])$$,'22023','Session teachers cannot be changed after attendance has been recorded',
  'Removing a teacher after attendance is rejected');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('ec.session')::uuid,'HG101 Class',now()-interval '10 minutes',now()+interval '1 hour',
  ARRAY['f4000000-0000-4000-8000-000000000002','f4000000-0000-4000-8000-000000000003','f4000000-0000-4000-8000-000000000001']::uuid[])$$,'22023',NULL,
  'Adding a teacher after attendance is rejected');
SELECT lives_ok($$SELECT public.update_curriculum_session(current_setting('ec.session')::uuid,'HG101 Class (renamed)',now()-interval '10 minutes',now()+interval '3 hours',
  ARRAY['f4000000-0000-4000-8000-000000000003','f4000000-0000-4000-8000-000000000002']::uuid[])$$,'Title and end time stay editable (same roster in any order)');
RESET ROLE;
SELECT is((SELECT expires_at FROM public.session_qr_tokens WHERE session_id=current_setting('ec.session')::uuid AND revoked_at IS NULL),
  now()+interval '3 hours 30 minutes','Extending the session extends the live QR');
-- The teacher loses the grant; the host can still extend the session without re-validating history.
DELETE FROM public.module_teaching_permissions WHERE user_id='f4000000-0000-4000-8000-000000000003';
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000002');
SELECT lives_ok($$SELECT public.update_curriculum_session(current_setting('ec.session')::uuid,'HG101 Class (renamed)',now()-interval '10 minutes',now()+interval '4 hours',
  ARRAY['f4000000-0000-4000-8000-000000000002','f4000000-0000-4000-8000-000000000003']::uuid[])$$,
  'Unchanged roster is not re-validated after a grant is revoked');
SELECT lives_ok($$SELECT set_config('ec.empty', public.create_curriculum_session('f4100000-0000-4000-8000-000000000101','No attendees yet',now()+interval '1 day',now()+interval '1 day 1 hour',
  ARRAY['f4000000-0000-4000-8000-000000000002']::uuid[])::text, true)$$,'Second session');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('ec.empty')::uuid,'No attendees yet',now()+interval '1 day',now()+interval '1 day 1 hour',
  ARRAY['f4000000-0000-4000-8000-000000000003']::uuid[])$$,'23514',NULL,'Before attendance, a roster change is still validated (revoked teacher rejected)');

-- --------------------------------------------------- provenance invariants
RESET ROLE;
UPDATE public.modules SET title='Salvation (revised)' WHERE id='f4100000-0000-4000-8000-000000000101';
UPDATE public.modules SET title='EC Foundations (revised)' WHERE id='f4100000-0000-4000-8000-000000000001';
UPDATE public.users SET is_active=false WHERE id='f4000000-0000-4000-8000-000000000003';
UPDATE public.users SET email='ec-manager-new@test.invalid' WHERE id='f4000000-0000-4000-8000-000000000002';
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.teachers(),'["EC Manager", "EC Teacher"]'::jsonb,'Teachers unchanged after grant revocation, deactivation, email change and edits');
SELECT is(public.get_my_completions()->0->'session'->>'id',current_setting('ec.session'),'Completion still points at the same session');
SELECT is(public.get_my_completions()->0->'session'->>'title','HG101 Class (renamed)','Session title shown is the current title of that same session');
RESET ROLE;
UPDATE public.users SET role='user' WHERE id='f4000000-0000-4000-8000-000000000002';
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.teachers(),'["EC Manager", "EC Teacher"]'::jsonb,'Teachers unchanged after demotion to Learner');
RESET ROLE;
SELECT throws_ok($$DELETE FROM auth.users WHERE id='f4000000-0000-4000-8000-000000000003'$$,'23503',NULL,
  'Hard-deleting an account that taught a session is blocked (history preserved; use deactivation)');
UPDATE public.users SET deleted_at=now(), is_active=false WHERE id='f4000000-0000-4000-8000-000000000003';
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.teachers(),'["EC Manager", "EC Teacher"]'::jsonb,'Soft-deleted teacher still credited');

-- ----------------------------------------------------------- account lifecycle
RESET ROLE;
UPDATE public.users SET role='admin', is_active=true, deleted_at=NULL WHERE id='f4000000-0000-4000-8000-000000000003';
SELECT is((SELECT count(*)::int FROM public.module_teaching_permissions WHERE user_id='f4000000-0000-4000-8000-000000000003')
  + (SELECT count(*)::int FROM public.admin_permissions WHERE user_id='f4000000-0000-4000-8000-000000000003'),0,'Reactivated/promoted Admin has no grants');
SELECT pg_temp.act('f4000000-0000-4000-8000-000000000003');
SELECT ok(NOT public.can_teach_module('f4100000-0000-4000-8000-000000000101'),'Promotion alone confers no teaching');
SELECT ok(public.is_session_teacher(current_setting('ec.session')::uuid),'Historical session teacher row still present');
SELECT ok(NOT public.is_session_manager(current_setting('ec.session')::uuid),'...but grants no management');
RESET ROLE;
SELECT throws_ok($$INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (gen_random_uuid(), 'ec-l1@test.invalid', now())$$,'23505',NULL,
  'Duplicate account emails are rejected');

SELECT * FROM finish();
ROLLBACK;
