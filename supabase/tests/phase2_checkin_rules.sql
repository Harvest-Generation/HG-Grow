BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- S Super Admin, A session manager (no legacy assignments, no manage_users),
-- A2 unrelated manager, T teacher without manage_sessions, L1..L7 learners.
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
 ('c2000000-0000-4000-8000-000000000001','ck-super@test.invalid',now(),'{"full_name":"CK Super"}'),
 ('c2000000-0000-4000-8000-000000000002','ck-manager@test.invalid',now(),'{"full_name":"CK Manager"}'),
 ('c2000000-0000-4000-8000-000000000003','ck-manager2@test.invalid',now(),'{"full_name":"CK Other"}'),
 ('c2000000-0000-4000-8000-000000000004','ck-teacher@test.invalid',now(),'{"full_name":"CK Teacher"}'),
 ('c2000000-0000-4000-8000-000000000011','ck-l1@test.invalid',now(),'{"full_name":"CK L1"}'),
 ('c2000000-0000-4000-8000-000000000012','ck-l2@test.invalid',now(),'{"full_name":"CK L2"}'),
 ('c2000000-0000-4000-8000-000000000013','ck-l3@test.invalid',now(),'{"full_name":"CK L3"}'),
 ('c2000000-0000-4000-8000-000000000014','ck-l4@test.invalid',now(),'{"full_name":"CK L4"}'),
 ('c2000000-0000-4000-8000-000000000015','ck-l5@test.invalid',now(),'{"full_name":"CK L5"}'),
 ('c2000000-0000-4000-8000-000000000016','ck-l6@test.invalid',now(),'{"full_name":"CK L6"}'),
 ('c2000000-0000-4000-8000-000000000017','ck-l7@test.invalid',now(),'{"full_name":"CK L7"}');
UPDATE public.users SET role='super_admin' WHERE id='c2000000-0000-4000-8000-000000000001';
UPDATE public.users SET role='admin' WHERE id IN ('c2000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000004');
-- Phase 3: Modules live inside a Track (teaching grants/sessions target Modules).
INSERT INTO public.modules (id, title, is_published) VALUES ('c21000ff-0000-4000-8000-000000000001','CK Track',true);
INSERT INTO public.modules (id, parent_id, title, module_code, is_published) VALUES ('c2100000-0000-4000-8000-000000000001','c21000ff-0000-4000-8000-000000000001','CK Module','CK1',true);
INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES
 ('c2000000-0000-4000-8000-000000000002','manage_sessions','c2000000-0000-4000-8000-000000000001'),
 ('c2000000-0000-4000-8000-000000000003','manage_sessions','c2000000-0000-4000-8000-000000000001');
INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by) VALUES
 ('c2000000-0000-4000-8000-000000000002','c2100000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001'),
 ('c2000000-0000-4000-8000-000000000003','c2100000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001'),
 ('c2000000-0000-4000-8000-000000000004','c2100000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');

CREATE FUNCTION pg_temp.act(actor uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END $$;
CREATE FUNCTION pg_temp.scan(token text) RETURNS text LANGUAGE sql AS $$ SELECT public.scan_session_qr(token)->>'result' $$;
CREATE FUNCTION pg_temp.att(learner uuid) RETURNS public.session_attendances LANGUAGE sql AS $$
  SELECT * FROM public.session_attendances WHERE learner_id = learner $$;
CREATE FUNCTION pg_temp.prog(learner uuid) RETURNS public.learner_progress LANGUAGE sql AS $$
  SELECT * FROM public.learner_progress WHERE learner_id = learner AND module_id = 'c2100000-0000-4000-8000-000000000001' $$;
CREATE FUNCTION pg_temp.audits(learner uuid, kind public.activity_event) RETURNS int LANGUAGE sql AS $$
  SELECT count(*)::int FROM public.activity_logs WHERE user_id = learner AND event = kind $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated;

SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT set_config('ck.session', public.create_curriculum_session('c2100000-0000-4000-8000-000000000001','CK Class',
  now()-interval '10 minutes', now()+interval '1 hour', ARRAY['c2000000-0000-4000-8000-000000000002']::uuid[])::text, true);
SELECT set_config('ck.token', (SELECT token FROM public.issue_session_qr_token(current_setting('ck.session')::uuid)), true);

-- ------------------------------------------------ manual attendee picker
SELECT ok(NOT public.is_assigned_teacher('c2000000-0000-4000-8000-000000000011')
  AND NOT public.has_admin_permission('manage_users'),'Manager has no legacy assignment and no manage_users');
SELECT is((SELECT count(*)::int FROM public.users WHERE role='user' AND email LIKE 'ck-%'),0,
  'Plain RLS hides learners from the manager (the old picker was empty)');
SELECT is((SELECT count(*)::int FROM public.list_session_attendance_candidates(current_setting('ck.session')::uuid) WHERE candidate_email LIKE 'ck-%'),7,
  'Session manager lists every eligible learner');
SELECT ok(NOT EXISTS (SELECT 1 FROM public.list_session_attendance_candidates(current_setting('ck.session')::uuid) c
  JOIN public.users u ON u.id = c.candidate_id WHERE u.role <> 'user' OR NOT u.is_active),'Picker lists only active learners');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000004');
SELECT throws_ok($$SELECT * FROM public.list_session_attendance_candidates(current_setting('ck.session')::uuid)$$,'42501',NULL,
  'Teacher without manage_sessions cannot use the picker');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000003');
SELECT throws_ok($$SELECT * FROM public.list_session_attendance_candidates(current_setting('ck.session')::uuid)$$,'42501',NULL,
  'Unrelated manager cannot use the picker');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000011');
SELECT throws_ok($$SELECT * FROM public.list_session_attendance_candidates(current_setting('ck.session')::uuid)$$,'42501',NULL,
  'Learner cannot use the picker');

-- ------------------------------------------ one QR, many learners
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.scan(current_setting('ck.token')),'completed','Learner 1 checks in');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000012');
SELECT is(pg_temp.scan(current_setting('ck.token')),'completed','Learner 2 checks in with the same QR');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000013');
SELECT is(pg_temp.scan(current_setting('ck.token')),'completed','Learner 3 checks in with the same QR');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.session_qr_tokens WHERE session_id=current_setting('ck.session')::uuid AND revoked_at IS NULL),1,
  'Scans do not revoke or consume the QR');
SELECT is((SELECT count(DISTINCT learner_id)::int FROM public.session_attendances WHERE session_id=current_setting('ck.session')::uuid AND attendance_method='qr'),3,
  'Each learner has an individual attendance');
SELECT ok((SELECT bool_and(a.scanned_at IS NOT NULL AND a.completion_granted_at = p.completed_at AND p.completion_method = 'qr_attendance')
  FROM public.session_attendances a JOIN public.learner_progress p ON p.learner_id = a.learner_id
  WHERE a.session_id=current_setting('ck.session')::uuid),'Each learner has own check-in time and completion');
SELECT is((SELECT sum(pg_temp.audits(l,'session_attendance_recorded') + pg_temp.audits(l,'module_completed'))::int
  FROM unnest(ARRAY['c2000000-0000-4000-8000-000000000011','c2000000-0000-4000-8000-000000000012','c2000000-0000-4000-8000-000000000013']::uuid[]) l),6,
  'One attendance + one completion audit per learner');

-- --------------------------------- repeat scans keep the original time
-- Earlier-scanned learner: move the recorded times back to prove preservation.
UPDATE public.session_attendances SET scanned_at = now()-interval '7 minutes', completion_granted_at = now()-interval '7 minutes'
WHERE learner_id='c2000000-0000-4000-8000-000000000011';
UPDATE public.learner_progress SET completed_at = now()-interval '7 minutes', started_at = now()-interval '7 minutes'
WHERE learner_id='c2000000-0000-4000-8000-000000000011';
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.scan(current_setting('ck.token')),'already_attended','Repeat scan is idempotent');
SELECT is(pg_temp.scan(current_setting('ck.token')),'already_attended','Second repeat scan is idempotent');
SELECT is((public.scan_session_qr(current_setting('ck.token'))->'attendance'->>'scanned_at')::timestamptz, now()-interval '7 minutes',
  'Repeat scan reports the original check-in time');
RESET ROLE;
SELECT is((pg_temp.att('c2000000-0000-4000-8000-000000000011')).scanned_at, now()-interval '7 minutes','Original check-in time preserved');
SELECT is((pg_temp.prog('c2000000-0000-4000-8000-000000000011')).completed_at, now()-interval '7 minutes','Original completion time preserved');
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000011','session_attendance_recorded'),1,'Repeat scans add no attendance audit');
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000011','module_completed'),1,'Repeat scans add no completion audit');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT is(public.add_session_attendees(current_setting('ck.session')::uuid,ARRAY['c2000000-0000-4000-8000-000000000011']::uuid[]),0,
  'Manual add after QR check-in changes nothing');
RESET ROLE;
SELECT results_eq($$SELECT attendance_method, manual_recorded_at FROM public.session_attendances WHERE learner_id='c2000000-0000-4000-8000-000000000011'$$,
  $$VALUES ('qr'::text, NULL::timestamptz)$$,'QR attendance keeps its method');

-- --------------------------------- manual attendance, then first QR scan
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT is(public.add_session_attendees(current_setting('ck.session')::uuid,ARRAY['c2000000-0000-4000-8000-000000000014']::uuid[]),1,
  'Manager records learner 4 manually using picker results');
RESET ROLE;
SELECT results_eq($$SELECT attendance_method, scanned_at IS NULL, manual_recorded_at IS NOT NULL, completion_granted_at IS NULL FROM public.session_attendances WHERE learner_id='c2000000-0000-4000-8000-000000000014'$$,
  $$VALUES ('manual'::text, true, true, true)$$,'Manual row has a manual time and no QR check-in time');
SELECT is((pg_temp.prog('c2000000-0000-4000-8000-000000000014')).status,'in_progress','Manual attendance does not complete');
UPDATE public.session_attendances SET manual_recorded_at = now()-interval '20 minutes' WHERE learner_id='c2000000-0000-4000-8000-000000000014';
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000014');
SELECT is(pg_temp.scan(current_setting('ck.token')),'completed','Manual row does not block the first QR check-in');
RESET ROLE;
SELECT results_eq($$SELECT attendance_method, scanned_at, manual_recorded_at, completion_granted_at FROM public.session_attendances WHERE learner_id='c2000000-0000-4000-8000-000000000014'$$,
  $$VALUES ('qr'::text, now(), now()-interval '20 minutes', now())$$,'First scan records its time; manual time kept separately');
SELECT results_eq($$SELECT status, completion_method, source_session_id, completed_at FROM public.learner_progress WHERE learner_id='c2000000-0000-4000-8000-000000000014'$$,
  $$VALUES ('completed'::text, 'qr_attendance'::text, current_setting('ck.session')::uuid, now())$$,'First scan completes the module');
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000014','session_attendance_recorded'),2,'Manual record and QR check-in each audited once');
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000014','module_completed'),1,'Completion audited once');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000014');
SELECT is(pg_temp.scan(current_setting('ck.token')),'already_attended','Repeat scan after manual-then-QR is idempotent');
RESET ROLE;
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000014','session_attendance_recorded'),2,'No extra audit on repeat');
SELECT throws_ok($$INSERT INTO public.session_attendances (session_id, learner_id, scanned_at, attendance_method) VALUES (current_setting('ck.session')::uuid,'c2000000-0000-4000-8000-000000000017',now(),'manual')$$,
  '23514',NULL,'Manual rows cannot carry a QR check-in time');
SELECT throws_ok($$INSERT INTO public.session_attendances (session_id, learner_id, attendance_method) VALUES (current_setting('ck.session')::uuid,'c2000000-0000-4000-8000-000000000017','qr')$$,
  '23514',NULL,'QR rows require a check-in time');

-- ------------------------ manual completion vs QR: first completion wins
-- Manual first: QR scan records attendance but keeps manual provenance.
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT is(public.add_session_attendees(current_setting('ck.session')::uuid,ARRAY['c2000000-0000-4000-8000-000000000015']::uuid[]),1,'Learner 5 recorded manually');
SELECT is(public.set_module_completion('c2000000-0000-4000-8000-000000000015','c2100000-0000-4000-8000-000000000001',true)->>'changed','true',
  'Manager completes learner 5 manually');
RESET ROLE;
UPDATE public.learner_progress SET completed_at = now()-interval '3 minutes' WHERE learner_id='c2000000-0000-4000-8000-000000000015';
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000015');
SELECT is(pg_temp.scan(current_setting('ck.token')),'attended_previously_completed','Later QR scan records attendance only');
RESET ROLE;
SELECT results_eq($$SELECT completion_method, source_session_id, completed_at, marked_by FROM public.learner_progress WHERE learner_id='c2000000-0000-4000-8000-000000000015'$$,
  $$VALUES ('manual_admin'::text, NULL::uuid, now()-interval '3 minutes', 'c2000000-0000-4000-8000-000000000002'::uuid)$$,'Manual completion keeps its time and provenance');
SELECT ok((pg_temp.att('c2000000-0000-4000-8000-000000000015')).scanned_at IS NOT NULL AND (pg_temp.att('c2000000-0000-4000-8000-000000000015')).completion_granted_at IS NULL,
  'QR check-in time recorded without claiming the completion');
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000015','module_completed'),1,'Only the manual completion is audited');

-- QR first: manual completion afterwards changes nothing.
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT is(public.set_module_completion('c2000000-0000-4000-8000-000000000012','c2100000-0000-4000-8000-000000000001',true)->>'changed','false',
  'Manual completion after QR is a no-op');
RESET ROLE;
SELECT results_eq($$SELECT completion_method, source_session_id, marked_by FROM public.learner_progress WHERE learner_id='c2000000-0000-4000-8000-000000000012'$$,
  $$VALUES ('qr_attendance'::text, current_setting('ck.session')::uuid, NULL::uuid)$$,'QR completion keeps its provenance');
SELECT is(pg_temp.audits('c2000000-0000-4000-8000-000000000012','module_completed'),1,'No manual completion audit');

-- Manual attendance, QR completion, then manual completion (the true
-- concurrent race is covered by scripts/test-session-qr-concurrency.py).
DELETE FROM public.learner_progress WHERE learner_id='c2000000-0000-4000-8000-000000000016';
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT is(public.add_session_attendees(current_setting('ck.session')::uuid,ARRAY['c2000000-0000-4000-8000-000000000016']::uuid[]),1,'Learner 6 recorded manually');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000016');
SELECT is(pg_temp.scan(current_setting('ck.token')),'completed','Learner 6 completes by QR');
SELECT pg_temp.act('c2000000-0000-4000-8000-000000000002');
SELECT is(public.set_module_completion('c2000000-0000-4000-8000-000000000016','c2100000-0000-4000-8000-000000000001',true)->>'changed','false',
  'Manual completion does not overwrite QR completion');
RESET ROLE;
SELECT is((pg_temp.prog('c2000000-0000-4000-8000-000000000016')).completion_method,'qr_attendance','QR provenance retained');

SELECT * FROM finish();
ROLLBACK;
