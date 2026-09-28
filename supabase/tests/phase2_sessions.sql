BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- Actors: S Super Admin, A session manager + teacher of M1, A2 same grants
-- (unrelated manager), T teacher of M1 only, N manage_sessions only,
-- C curriculum manager only, X inactive Admin, L1-L4 learners, LI inactive learner.
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
 ('a2000000-0000-4000-8000-000000000001','p2-super@test.invalid',now(),'{"full_name":"P2 Super"}'),
 ('a2000000-0000-4000-8000-000000000002','p2-manager@test.invalid',now(),'{"full_name":"P2 Manager"}'),
 ('a2000000-0000-4000-8000-000000000003','p2-manager2@test.invalid',now(),'{"full_name":"P2 Other Manager"}'),
 ('a2000000-0000-4000-8000-000000000004','p2-teacher@test.invalid',now(),'{"full_name":"P2 Teacher"}'),
 ('a2000000-0000-4000-8000-000000000005','p2-sessions-only@test.invalid',now(),'{"full_name":"P2 Sessions Only"}'),
 ('a2000000-0000-4000-8000-000000000006','p2-curriculum@test.invalid',now(),'{"full_name":"P2 Curriculum"}'),
 ('a2000000-0000-4000-8000-000000000007','p2-inactive-admin@test.invalid',now(),'{"full_name":"P2 Inactive Admin"}'),
 ('a2000000-0000-4000-8000-000000000011','p2-learner1@test.invalid',now(),'{"full_name":"P2 Learner One"}'),
 ('a2000000-0000-4000-8000-000000000012','p2-learner2@test.invalid',now(),'{"full_name":"P2 Learner Two"}'),
 ('a2000000-0000-4000-8000-000000000013','p2-learner3@test.invalid',now(),'{"full_name":"P2 Learner Three"}'),
 ('a2000000-0000-4000-8000-000000000014','p2-learner4@test.invalid',now(),'{"full_name":"P2 Learner Four"}'),
 ('a2000000-0000-4000-8000-000000000015','p2-inactive@test.invalid',now(),'{"full_name":"P2 Inactive"}');
UPDATE public.users SET role='super_admin' WHERE id='a2000000-0000-4000-8000-000000000001';
UPDATE public.users SET role='admin' WHERE id IN ('a2000000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000003',
  'a2000000-0000-4000-8000-000000000004','a2000000-0000-4000-8000-000000000005','a2000000-0000-4000-8000-000000000006',
  'a2000000-0000-4000-8000-000000000007');
-- Phase 3: Modules live inside a Track (teaching grants/sessions target Modules).
INSERT INTO public.modules (id, title, is_published) VALUES ('a21000ff-0000-4000-8000-000000000001','P2 Track',true);
INSERT INTO public.modules (id, parent_id, title, module_code, is_published) VALUES
 ('a2100000-0000-4000-8000-000000000001','a21000ff-0000-4000-8000-000000000001','P2 Salvation','HG101',true),
 ('a2100000-0000-4000-8000-000000000002','a21000ff-0000-4000-8000-000000000001','P2 Other','HG102',true);
INSERT INTO public.module_versions (id, module_id, version, storage_path, file_name, is_current, language) VALUES
 ('a2200000-0000-4000-8000-000000000001','a2100000-0000-4000-8000-000000000001',1,
  'modules/a2100000-0000-4000-8000-000000000001/en/1/notes.pdf','notes.pdf',true,'en');
INSERT INTO storage.objects (bucket_id, name) VALUES
 ('study-notes','modules/a2100000-0000-4000-8000-000000000001/en/1/notes.pdf');
INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES
 ('a2000000-0000-4000-8000-000000000002','manage_sessions','a2000000-0000-4000-8000-000000000001'),
 ('a2000000-0000-4000-8000-000000000003','manage_sessions','a2000000-0000-4000-8000-000000000001'),
 ('a2000000-0000-4000-8000-000000000005','manage_sessions','a2000000-0000-4000-8000-000000000001'),
 ('a2000000-0000-4000-8000-000000000006','manage_curriculum','a2000000-0000-4000-8000-000000000001');
INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by) VALUES
 ('a2000000-0000-4000-8000-000000000002','a2100000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001'),
 ('a2000000-0000-4000-8000-000000000003','a2100000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001'),
 ('a2000000-0000-4000-8000-000000000004','a2100000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001'),
 ('a2000000-0000-4000-8000-000000000007','a2100000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001');
UPDATE public.users SET is_active=false WHERE id IN ('a2000000-0000-4000-8000-000000000007','a2000000-0000-4000-8000-000000000015');
SELECT is((SELECT count(*)::int FROM public.module_teaching_permissions WHERE user_id='a2000000-0000-4000-8000-000000000007'),0,
  'Phase 1 deactivation cleanup still removes teaching grants');

CREATE FUNCTION pg_temp.act(actor uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END $$;
CREATE FUNCTION pg_temp.scan(token text) RETURNS text LANGUAGE sql AS $$
  SELECT public.scan_session_qr(token)->>'result';
$$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated, anon;

-- ---------------------------------------------------------------- schema
SELECT has_table('public','curriculum_sessions','Events were renamed to curriculum_sessions');
SELECT hasnt_table('public','events','No competing events table remains');
SELECT has_table('public','session_attendances','Attendances were renamed');
SELECT col_is_unique('public','session_attendances',ARRAY['session_id','learner_id'],'One attendance per learner/session');
SELECT col_is_unique('public','session_teachers',ARRAY['session_id','admin_id'],'Unique session teacher');
SELECT col_is_unique('public','learner_progress',ARRAY['learner_id','module_id'],'One progress row per learner/module');
SELECT hasnt_column('public','session_qr_tokens','token','Raw QR tokens are never stored');
SELECT is((SELECT pronargs::int FROM pg_proc WHERE oid='public.scan_session_qr(text)'::regprocedure),1,
  'scan_session_qr accepts only the token (no learner/module/completion input)');
SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.curriculum_sessions'::regclass,
  'public.session_teachers'::regclass,'public.session_qr_tokens'::regclass,'public.session_attendances'::regclass)),
  'RLS enabled on every session table');
SELECT ok((SELECT bool_and(proconfig @> ARRAY['search_path=""']) FROM pg_proc WHERE proname IN
  ('scan_session_qr','create_curriculum_session','update_curriculum_session','close_curriculum_session',
   'issue_session_qr_token','revoke_session_qr_tokens','add_session_attendees','set_module_completion',
   'is_session_manager','can_access_module_notes')),'Phase 2 definer functions pin search_path');
SELECT ok(NOT has_function_privilege('anon','public.scan_session_qr(text)','EXECUTE'),'anon cannot scan');
SELECT ok(NOT has_function_privilege('service_role','public.scan_session_qr(text)','EXECUTE'),'service role cannot scan on behalf of learners');
SELECT ok(NOT has_function_privilege('authenticated','app_private.replace_session_teachers(uuid,uuid,uuid[],uuid)','EXECUTE'),
  'Internal helpers are not callable');
SELECT ok(NOT has_table_privilege('service_role','public.session_qr_tokens','SELECT'),'Service role cannot read token hashes');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='protect_last_super_admin'),'Last Super Admin guard remains installed');

-- ------------------------------------------------------ session permissions
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000011');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Learner session',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000011']::uuid[])$$,
  '42501',NULL,'Learner cannot create sessions');
SELECT throws_ok($$INSERT INTO public.curriculum_sessions(module_id,title,starts_at,ends_at,created_by) VALUES ('a2100000-0000-4000-8000-000000000001','x',now(),now()+interval '1 hour','a2000000-0000-4000-8000-000000000011')$$,
  '42501',NULL,'Learner cannot insert sessions directly');
SELECT throws_ok($$INSERT INTO public.session_teachers(session_id,admin_id) SELECT id,'a2000000-0000-4000-8000-000000000011' FROM public.curriculum_sessions LIMIT 1$$,
  '42501',NULL,'Learner cannot insert themselves as session teacher');
SELECT throws_ok($$SELECT * FROM public.list_session_teacher_candidates('a2100000-0000-4000-8000-000000000001')$$,'42501',NULL,
  'Learner cannot list teacher candidates');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Teach only',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000004']::uuid[])$$,
  '42501','Permission required: manage_sessions','Teaching grant alone cannot create sessions');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000005');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Sessions only',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000005']::uuid[])$$,
  '42501','Module teaching permission required','manage_sessions alone cannot create sessions for an unteachable module');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000002','Wrong module',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000002']::uuid[])$$,
  '42501','Module teaching permission required','Manager cannot create sessions for modules they cannot teach');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Learner teacher',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000011']::uuid[])$$,
  '23514',NULL,'Learners cannot be session teachers');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Inactive teacher',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000007']::uuid[])$$,
  '23514',NULL,'Inactive Admins cannot be session teachers');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Ungranted teacher',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000005']::uuid[])$$,
  '23514',NULL,'Admins without the module grant cannot be session teachers');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','No teacher',now(),now()+interval '1 hour',ARRAY[]::uuid[])$$,
  '22023',NULL,'A session needs at least one teacher');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Backwards',now(),now()-interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000002']::uuid[])$$,
  '22023',NULL,'Session end must follow its start');
SELECT is((SELECT array_agg(candidate_id ORDER BY candidate_id) FROM public.list_session_teacher_candidates('a2100000-0000-4000-8000-000000000001') WHERE candidate_id::text LIKE 'a2%'),
  ARRAY['a2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000003','a2000000-0000-4000-8000-000000000004']::uuid[],
  'Candidates are exactly active Super Admins and Admins granted the module');
SELECT lives_ok($$SELECT set_config('test.session_a', public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Foundations Class',now()-interval '10 minutes',now()+interval '1 hour',
  ARRAY['a2000000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000004']::uuid[])::text, true)$$,
  'Admin with manage_sessions and teaching grant creates a multi-teacher session');
SELECT lives_ok($$SELECT set_config('test.session_b', public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Foundations Repeat',now()-interval '5 minutes',now()+interval '2 hours',
  ARRAY['a2000000-0000-4000-8000-000000000002']::uuid[])::text, true)$$,'Second session for the same module');
SELECT lives_ok($$SELECT set_config('test.session_future', public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','Tomorrow',now()+interval '1 day',now()+interval '1 day 2 hours',
  ARRAY['a2000000-0000-4000-8000-000000000002']::uuid[])::text, true)$$,'Future session');
SELECT is((SELECT count(*)::int FROM public.session_teachers WHERE session_id=current_setting('test.session_a')::uuid),2,'Both teachers recorded');
SELECT is((SELECT status FROM public.curriculum_sessions WHERE id=current_setting('test.session_a')::uuid),'scheduled','New sessions are scheduled');
SELECT ok(public.is_session_manager(current_setting('test.session_a')::uuid),'Creator manages the session');
SELECT throws_ok($$INSERT INTO public.session_attendances(session_id,learner_id,attendance_method) VALUES (current_setting('test.session_a')::uuid,'a2000000-0000-4000-8000-000000000012','qr')$$,
  '42501',NULL,'Managers cannot write attendance directly');
SELECT throws_ok($$UPDATE public.learner_progress SET status='completed' WHERE learner_id='a2000000-0000-4000-8000-000000000011'$$,
  '42501',NULL,'Managers cannot write completion directly');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE event='session_created' AND entity_id=current_setting('test.session_a')::uuid
  AND metadata->>'module_id'='a2100000-0000-4000-8000-000000000001'),1,'Session creation audited with module metadata');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT ok(public.is_session_teacher(current_setting('test.session_a')::uuid),'Assigned Admin is a session teacher');
SELECT ok(NOT public.is_session_manager(current_setting('test.session_a')::uuid),'Teaching a session does not grant management');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('test.session_a')::uuid,'Hijack',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000004']::uuid[])$$,
  '42501',NULL,'Teacher without manage_sessions cannot edit');
SELECT throws_ok($$SELECT * FROM public.issue_session_qr_token(current_setting('test.session_a')::uuid)$$,'42501',NULL,
  'Teacher without manage_sessions cannot issue QR');
SELECT is((SELECT count(*)::int FROM public.curriculum_sessions WHERE id=current_setting('test.session_a')::uuid),1,'Session teachers can read their session');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000003');
SELECT ok(NOT public.is_session_manager(current_setting('test.session_a')::uuid),'Unrelated manager does not manage another Admin''s session');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('test.session_a')::uuid,'Hijack',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000003']::uuid[])$$,
  '42501',NULL,'Unrelated manager cannot add themselves to another session');
SELECT is((SELECT count(*)::int FROM public.curriculum_sessions WHERE id=current_setting('test.session_a')::uuid),0,'Unrelated manager cannot read the session');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000001');
SELECT lives_ok($$SELECT set_config('test.session_s', public.create_curriculum_session('a2100000-0000-4000-8000-000000000002','Super session',now()-interval '10 minutes',now()+interval '1 hour',
  ARRAY['a2000000-0000-4000-8000-000000000001']::uuid[])::text, true)$$,'Super Admin creates a session for any module');
SELECT ok(public.is_session_manager(current_setting('test.session_a')::uuid),'Super Admin manages every session');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000002','Bad teacher',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000004']::uuid[])$$,
  '23514',NULL,'Even Super Admins cannot assign Admins lacking the module grant');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT lives_ok($$SELECT public.update_curriculum_session(current_setting('test.session_a')::uuid,'Foundations Class',now()-interval '10 minutes',now()+interval '1 hour',
  ARRAY['a2000000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000004']::uuid[])$$,'Manager edits own session');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE event='session_updated' AND entity_id=current_setting('test.session_a')::uuid),1,'Session update audited');
SELECT throws_ok($$UPDATE public.curriculum_sessions SET module_id='a2100000-0000-4000-8000-000000000002' WHERE id=current_setting('test.session_a')::uuid$$,
  '23514',NULL,'Session module is immutable even for privileged writes');

-- ------------------------------------------------------------------ QR
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT lives_ok($$SELECT set_config('test.token_a', (SELECT token FROM public.issue_session_qr_token(current_setting('test.session_a')::uuid)), true)$$,'Manager issues QR');
SELECT ok(current_setting('test.token_a') ~ '^[A-Za-z0-9_-]{43}$','Token is 256-bit base64url');
SELECT is((SELECT status FROM public.curriculum_sessions WHERE id=current_setting('test.session_a')::uuid),'active','Issuing QR activates the session');
SELECT is((SELECT count(*)::int FROM public.session_qr_tokens WHERE session_id=current_setting('test.session_a')::uuid AND revoked_at IS NULL),1,'Manager can read QR metadata');
SELECT throws_ok($$SELECT token_hash FROM public.session_qr_tokens$$,'42501',NULL,'Managers cannot read token hashes');
SELECT lives_ok($$SELECT set_config('test.token_b', (SELECT token FROM public.issue_session_qr_token(current_setting('test.session_b')::uuid)), true)$$,'Second session QR');
SELECT lives_ok($$SELECT set_config('test.token_future', (SELECT token FROM public.issue_session_qr_token(current_setting('test.session_future')::uuid)), true)$$,'Future session QR');
RESET ROLE;
SELECT is((SELECT token_hash FROM public.session_qr_tokens WHERE session_id=current_setting('test.session_a')::uuid AND revoked_at IS NULL),
  sha256(convert_to(current_setting('test.token_a'),'UTF8')),'Only the SHA-256 hash is stored');
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE event='session_qr_generated' AND entity_id=current_setting('test.session_a')::uuid
  AND NOT metadata::text LIKE '%'||current_setting('test.token_a')||'%'),1,'QR generation audited without the raw token');

SELECT pg_temp.act('a2000000-0000-4000-8000-000000000011');
SELECT throws_ok($$SELECT token_hash FROM public.session_qr_tokens$$,'42501',NULL,'Learners cannot read token hashes');
SELECT is((SELECT count(*)::int FROM public.session_qr_tokens),0,'Learners cannot read QR metadata');
SELECT is(pg_temp.scan('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'),'invalid_token','Unknown token rejected');
SELECT is(pg_temp.scan(current_setting('test.session_a')),'invalid_token','Raw session UUID is not a QR credential');
SELECT is(pg_temp.scan('../../'||current_setting('test.token_a')),'invalid_token','Malformed token rejected');
SELECT is(pg_temp.scan(NULL),'invalid_token','Missing token rejected');
SELECT is(pg_temp.scan(current_setting('test.token_future')),'session_not_open','Scheduled session rejects scans before its window');
SELECT is((SELECT count(*)::int FROM public.session_attendances),0,'Rejected scans write nothing');

-- Valid scan: one attendance + one completion + audit, all server-derived.
SELECT is(pg_temp.scan(current_setting('test.token_a')),'completed','Valid QR completes the module');
SELECT is((SELECT count(*)::int FROM public.session_attendances WHERE learner_id='a2000000-0000-4000-8000-000000000011'),1,'One attendance recorded');
SELECT is((SELECT attendance_method FROM public.session_attendances WHERE learner_id='a2000000-0000-4000-8000-000000000011'),'qr','Attendance method is qr');
SELECT results_eq($$SELECT status, completion_method, source_session_id FROM public.learner_progress
  WHERE learner_id='a2000000-0000-4000-8000-000000000011' AND module_id='a2100000-0000-4000-8000-000000000001'$$,
  $$VALUES ('completed'::text, 'qr_attendance'::text, current_setting('test.session_a')::uuid)$$,'Completion with QR provenance');
SELECT ok((SELECT p.completed_at = a.scanned_at AND a.completion_granted_at = p.completed_at AND p.started_at <= p.completed_at
  FROM public.learner_progress p JOIN public.session_attendances a ON a.learner_id=p.learner_id
  WHERE p.learner_id='a2000000-0000-4000-8000-000000000011' AND p.module_id='a2100000-0000-4000-8000-000000000001'),
  'Attendance and completion timestamps are consistent');
SELECT is(public.scan_session_qr(current_setting('test.token_a'))->'module'->>'module_code','HG101','Scan returns module details');
SELECT is(public.scan_session_qr(current_setting('test.token_a'))->'teachers','["P2 Manager", "P2 Teacher"]'::jsonb,'Scan returns all session teachers');
SELECT is(pg_temp.scan(current_setting('test.token_a')),'already_attended','Duplicate scan is an idempotent success');
SELECT is((SELECT count(*)::int FROM public.session_attendances WHERE learner_id='a2000000-0000-4000-8000-000000000011'),1,'Duplicate scan keeps one attendance');
SELECT is((SELECT count(*)::int FROM public.learner_progress WHERE learner_id='a2000000-0000-4000-8000-000000000011' AND status='completed'),1,'Duplicate scan keeps one completion');
SELECT ok(public.can_access_module_notes('a2100000-0000-4000-8000-000000000001'),'Completed learner can access notes');
SELECT is((SELECT count(*)::int FROM storage.objects WHERE bucket_id='study-notes'),1,'Completed learner can read the note object');
SELECT is((SELECT (public.get_my_module_completion('a2100000-0000-4000-8000-000000000001'))->'session'->>'title'),'Foundations Class','Learner sees completion session provenance');

-- A later session of the same module adds attendance but keeps provenance.
SELECT is(pg_temp.scan(current_setting('test.token_b')),'attended_previously_completed','Later session records attendance only');
SELECT is((SELECT count(*)::int FROM public.session_attendances WHERE learner_id='a2000000-0000-4000-8000-000000000011'),2,'Attendance is per session');
SELECT is((SELECT source_session_id FROM public.learner_progress WHERE learner_id='a2000000-0000-4000-8000-000000000011' AND module_id='a2100000-0000-4000-8000-000000000001'),
  current_setting('test.session_a')::uuid,'Original completion provenance preserved');
SELECT ok((SELECT completion_granted_at IS NULL FROM public.session_attendances WHERE learner_id='a2000000-0000-4000-8000-000000000011' AND session_id=current_setting('test.session_b')::uuid),
  'Later attendance is not marked as granting completion');
SELECT throws_ok($$SELECT public.set_module_completion('a2000000-0000-4000-8000-000000000012','a2100000-0000-4000-8000-000000000001',true)$$,'42501',NULL,
  'Learner cannot complete another learner');
SELECT throws_ok($$SELECT public.set_module_completion('a2000000-0000-4000-8000-000000000011','a2100000-0000-4000-8000-000000000002',true)$$,'42501',NULL,
  'Learner cannot complete themselves manually');
SELECT is((SELECT count(*)::int FROM public.session_attendances WHERE learner_id<>'a2000000-0000-4000-8000-000000000011'),0,'Learner cannot read other attendances');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE user_id='a2000000-0000-4000-8000-000000000011' AND event='session_attendance_recorded'),2,'Each attendance audited once');
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE user_id='a2000000-0000-4000-8000-000000000011' AND event='module_completed'
  AND metadata->>'completion_method'='qr_attendance' AND metadata->>'session_id'=current_setting('test.session_a')),1,'QR completion audited once with provenance');
SELECT ok((SELECT cohort_label IS NULL FROM public.learner_profiles WHERE user_id='a2000000-0000-4000-8000-000000000011') IS NOT FALSE,
  'Scanning does not change the learner cohort');

-- Notes before completion.
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000012');
SELECT ok(NOT public.can_access_module_notes('a2100000-0000-4000-8000-000000000001'),'Uncompleted learner cannot access notes');
SELECT is((SELECT count(*)::int FROM storage.objects WHERE bucket_id='study-notes'),0,'Direct storage read denied before completion');
SELECT is((SELECT count(*)::int FROM public.modules WHERE id='a2100000-0000-4000-8000-000000000001'),1,'Module details remain visible before completion');

-- Revoke / regenerate.
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT is(public.revoke_session_qr_tokens(current_setting('test.session_a')::uuid),1,'Manager revokes the live QR');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000012');
SELECT is(pg_temp.scan(current_setting('test.token_a')),'revoked_token','Revoked QR stops working immediately');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT lives_ok($$SELECT set_config('test.token_a2', (SELECT token FROM public.issue_session_qr_token(current_setting('test.session_a')::uuid)), true)$$,'Manager regenerates QR');
SELECT lives_ok($$SELECT set_config('test.token_a3', (SELECT token FROM public.issue_session_qr_token(current_setting('test.session_a')::uuid)), true)$$,'Regenerating again');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000012');
SELECT is(pg_temp.scan(current_setting('test.token_a2')),'revoked_token','Regeneration revokes the previous QR');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'completed','Regenerated QR works');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE event='session_qr_revoked' AND entity_id=current_setting('test.session_a')::uuid),1,'QR revocation audited');

-- Expiry, cancellation, deletion and inactive/ineligible accounts.
UPDATE public.session_qr_tokens SET valid_from=now()-interval '3 hours', expires_at=now()-interval '1 second'
WHERE session_id=current_setting('test.session_b')::uuid;
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000013');
SELECT is(pg_temp.scan(current_setting('test.token_b')),'expired_token','Expired QR rejected');
RESET ROLE;
UPDATE public.session_qr_tokens SET valid_from=now()-interval '1 hour', expires_at=now()+interval '1 hour'
WHERE session_id=current_setting('test.session_b')::uuid;
UPDATE public.curriculum_sessions SET status='cancelled' WHERE id=current_setting('test.session_b')::uuid;
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000013');
SELECT is(pg_temp.scan(current_setting('test.token_b')),'session_cancelled','Cancelled session rejected');
RESET ROLE;
UPDATE public.curriculum_sessions SET status='active', deleted_at=now() WHERE id=current_setting('test.session_b')::uuid;
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000013');
SELECT is(pg_temp.scan(current_setting('test.token_b')),'session_unavailable','Deleted session rejected');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000015');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'inactive_account','Inactive learner cannot scan');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'teacher_cannot_attend','Session teacher cannot check into own session');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000001');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'role_not_allowed','Super Admins do not check in as learners');
RESET ROLE;
UPDATE public.users SET is_active=false WHERE id='a2000000-0000-4000-8000-000000000014';
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000014');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'inactive_account','Deactivated learner cannot scan');
SELECT is((SELECT count(*)::int FROM public.session_attendances WHERE learner_id IN ('a2000000-0000-4000-8000-000000000013','a2000000-0000-4000-8000-000000000014','a2000000-0000-4000-8000-000000000015')),0,
  'Rejected learners have no attendance');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '', true);
SET LOCAL ROLE authenticated;
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'unauthenticated','A request without a user identity cannot scan');
RESET ROLE;

-- ---------------------------------------------------- notes: staff access
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT ok(public.can_access_module_notes('a2100000-0000-4000-8000-000000000001'),'Admin with module teaching grant can access notes');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000005');
SELECT ok(NOT public.can_access_module_notes('a2100000-0000-4000-8000-000000000001'),'Admin without teaching/curriculum grant cannot access notes');
SELECT is((SELECT count(*)::int FROM storage.objects WHERE bucket_id='study-notes'),0,'Ungranted Admin cannot read storage directly');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000006');
SELECT ok(public.can_access_module_notes('a2100000-0000-4000-8000-000000000001'),'Curriculum manager can access notes');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000001');
SELECT ok(public.can_access_module_notes('a2100000-0000-4000-8000-000000000001'),'Super Admin can access notes');
SELECT is((SELECT count(*)::int FROM storage.objects WHERE bucket_id='study-notes'),1,'Super Admin can read storage');

-- ------------------------------------ manual attendance and manual completion
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT throws_ok($$SELECT public.add_session_attendees(current_setting('test.session_a')::uuid,ARRAY['a2000000-0000-4000-8000-000000000013']::uuid[])$$,
  '42501',NULL,'Teacher without manage_sessions cannot add attendees');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT throws_ok($$SELECT public.add_session_attendees(current_setting('test.session_a')::uuid,ARRAY['a2000000-0000-4000-8000-000000000003']::uuid[])$$,
  '23514',NULL,'Only active learners can be added');
SELECT is(public.add_session_attendees(current_setting('test.session_a')::uuid,ARRAY['a2000000-0000-4000-8000-000000000013']::uuid[]),1,'Manager adds manual attendance');
SELECT is(public.add_session_attendees(current_setting('test.session_a')::uuid,ARRAY['a2000000-0000-4000-8000-000000000013']::uuid[]),0,'Manual attendance is idempotent');
SELECT results_eq($$SELECT a.attendance_method, a.recorded_by, p.status FROM public.session_attendances a
  JOIN public.learner_progress p ON p.learner_id=a.learner_id AND p.module_id='a2100000-0000-4000-8000-000000000001'
  WHERE a.learner_id='a2000000-0000-4000-8000-000000000013'$$,
  $$VALUES ('manual'::text, 'a2000000-0000-4000-8000-000000000002'::uuid, 'in_progress'::text)$$,'Manual attendance does not grant completion');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT is((SELECT count(*)::int FROM public.learner_progress WHERE learner_id='a2000000-0000-4000-8000-000000000013'),1,
  'Session teacher can read attendee progress without a permanent assignment');
SELECT lives_ok($$SELECT public.set_module_completion('a2000000-0000-4000-8000-000000000013','a2100000-0000-4000-8000-000000000001',true)$$,
  'Session teacher with module grant can manually complete an attendee');
SELECT throws_ok($$SELECT public.set_module_completion('a2000000-0000-4000-8000-000000000012','a2100000-0000-4000-8000-000000000002',true)$$,'42501',NULL,
  'Session teacher cannot complete unrelated module/learner');
RESET ROLE;
SELECT results_eq($$SELECT status, completion_method, marked_by, source_session_id FROM public.learner_progress
  WHERE learner_id='a2000000-0000-4000-8000-000000000013' AND module_id='a2100000-0000-4000-8000-000000000001'$$,
  $$VALUES ('completed'::text, 'manual_admin'::text, 'a2000000-0000-4000-8000-000000000004'::uuid, NULL::uuid)$$,'Manual completion provenance');
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE user_id='a2000000-0000-4000-8000-000000000013' AND event='module_completed'
  AND metadata->>'completion_method'='manual_admin'),1,'Manual completion audited atomically');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000004');
SELECT lives_ok($$SELECT public.set_module_completion('a2000000-0000-4000-8000-000000000013','a2100000-0000-4000-8000-000000000001',false)$$,'Manual un-completion');
RESET ROLE;
SELECT results_eq($$SELECT status, completion_method, source_session_id FROM public.learner_progress
  WHERE learner_id='a2000000-0000-4000-8000-000000000013' AND module_id='a2100000-0000-4000-8000-000000000001'$$,
  $$VALUES ('in_progress'::text, NULL::text, NULL::uuid)$$,'Un-completion clears completion provenance');
SELECT throws_ok($$UPDATE public.learner_progress SET status='completed' WHERE learner_id='a2000000-0000-4000-8000-000000000013'$$,
  '23514',NULL,'Completion without provenance is rejected by the schema');

-- ------------------------------------------- revocation and self-expansion
DELETE FROM public.module_teaching_permissions WHERE user_id='a2000000-0000-4000-8000-000000000004';
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','After revoke',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000004']::uuid[])$$,
  '23514',NULL,'Revoked teacher cannot be assigned to new sessions');
SELECT is((SELECT count(*)::int FROM public.session_teachers WHERE session_id=current_setting('test.session_a')::uuid),2,
  'Revocation keeps historical session teachers');
SELECT throws_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by) VALUES ('a2000000-0000-4000-8000-000000000002','a2100000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000002')$$,
  NULL,NULL,'Admin cannot self-grant teaching through the session workflow');
SELECT throws_ok($$SELECT * FROM public.issue_session_qr_token(current_setting('test.session_s')::uuid)$$,'42501',NULL,
  'Admin cannot issue QR for another Admin''s session');
RESET ROLE;
DELETE FROM public.module_teaching_permissions WHERE user_id='a2000000-0000-4000-8000-000000000002';
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000002');
SELECT ok(NOT public.is_session_manager(current_setting('test.session_a')::uuid),'Revoking teaching removes session management');
SELECT throws_ok($$SELECT public.create_curriculum_session('a2100000-0000-4000-8000-000000000001','After own revoke',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000002']::uuid[])$$,
  '42501','Module teaching permission required','Revoked Admin can no longer create sessions for the module');
SELECT throws_ok($$SELECT * FROM public.issue_session_qr_token(current_setting('test.session_a')::uuid)$$,'42501',NULL,
  'Revoked Admin can no longer issue QR');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000012');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'already_attended','Existing QR keeps serving learners after teacher revocation');

-- ------------------------------------------------------------- closing
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000001');
SELECT lives_ok($$SELECT public.close_curriculum_session(current_setting('test.session_a')::uuid,'cancelled')$$,'Super Admin cancels session');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('test.session_a')::uuid,'Edit',now(),now()+interval '1 hour',ARRAY['a2000000-0000-4000-8000-000000000001']::uuid[])$$,
  '22023',NULL,'Cancelled sessions cannot be edited');
SELECT throws_ok($$SELECT * FROM public.issue_session_qr_token(current_setting('test.session_a')::uuid)$$,'22023',NULL,'Cancelled sessions cannot issue QR');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.session_qr_tokens WHERE session_id=current_setting('test.session_a')::uuid AND revoked_at IS NULL),0,
  'Cancelling revokes all QR tokens');
SELECT is((SELECT count(*)::int FROM public.activity_logs WHERE event='session_cancelled' AND entity_id=current_setting('test.session_a')::uuid),1,'Cancellation audited');
SELECT pg_temp.act('a2000000-0000-4000-8000-000000000013');
SELECT is(pg_temp.scan(current_setting('test.token_a3')),'revoked_token','Cancelled session QR rejected');

SELECT * FROM finish();
ROLLBACK;
