BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- Retired production-only RPCs and the production timestamp invariant.
SELECT is((SELECT count(*)::int FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN (
  'actor_can_manage_event','actor_can_manage_learner','add_learners_to_event_atomic','assert_rpc_actor',
  'claim_due_module_reminders','complete_module_atomic','create_module_atomic','enroll_in_event_atomic',
  'finalize_module_version_atomic','mark_reminder_failed','mark_reminder_sent','reopen_module_atomic',
  'reorder_modules_atomic','save_reflection_atomic','start_module_atomic')),0,
  'Legacy-role transactional RPCs are removed before Phase 1 roles apply');
SELECT ok((SELECT convalidated FROM pg_constraint WHERE conname = 'learner_progress_timestamp_state_check'),
  'Production timestamp/state constraint is present and validated');
SELECT has_table('public','reminder_deliveries','Production reminder_deliveries table is kept');

-- Fixtures: S super, M manager-creator (not a teacher), T teacher, L1..L3 learners.
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
 ('d2000000-0000-4000-8000-000000000001','af-super@test.invalid',now(),'{"full_name":"AF Super"}'),
 ('d2000000-0000-4000-8000-000000000002','af-manager@test.invalid',now(),'{"full_name":"AF Manager"}'),
 ('d2000000-0000-4000-8000-000000000003','af-teacher@test.invalid',now(),'{"full_name":"AF Teacher"}'),
 ('d2000000-0000-4000-8000-000000000011','af-l1@test.invalid',now(),'{"full_name":"AF L1"}'),
 ('d2000000-0000-4000-8000-000000000012','af-l2@test.invalid',now(),'{"full_name":"AF L2"}'),
 ('d2000000-0000-4000-8000-000000000013','af-l3@test.invalid',now(),'{"full_name":"AF L3"}');
UPDATE public.users SET role='super_admin' WHERE id='d2000000-0000-4000-8000-000000000001';
UPDATE public.users SET role='admin' WHERE id IN ('d2000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000003');
-- Phase 3: Modules live inside a Track (teaching grants/sessions target Modules).
INSERT INTO public.modules (id, title, is_published) VALUES ('d21000ff-0000-4000-8000-000000000001','AF Track',true);
INSERT INTO public.modules (id, parent_id, title, is_published) VALUES ('d2100000-0000-4000-8000-000000000001','d21000ff-0000-4000-8000-000000000001','AF Module',true);
INSERT INTO public.admin_permissions (user_id, permission, granted_by) VALUES
 ('d2000000-0000-4000-8000-000000000002','manage_sessions','d2000000-0000-4000-8000-000000000001');
INSERT INTO public.module_teaching_permissions (user_id, module_id, granted_by) VALUES
 ('d2000000-0000-4000-8000-000000000002','d2100000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000001'),
 ('d2000000-0000-4000-8000-000000000003','d2100000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000001');

CREATE FUNCTION pg_temp.act(actor uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END $$;
CREATE FUNCTION pg_temp.scan(token text) RETURNS text LANGUAGE sql AS $$ SELECT public.scan_session_qr(token)->>'result' $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated;

SELECT pg_temp.act('d2000000-0000-4000-8000-000000000002');
SELECT set_config('af.session', public.create_curriculum_session('d2100000-0000-4000-8000-000000000001','AF Class',
  now()-interval '10 minutes', now()+interval '1 hour', ARRAY['d2000000-0000-4000-8000-000000000003']::uuid[])::text, true);
SELECT set_config('af.token', (SELECT token FROM public.issue_session_qr_token(current_setting('af.session')::uuid)), true);

-- #7 creator who is not a listed teacher cannot self-check-in.
SELECT is(pg_temp.scan(current_setting('af.token')),'teacher_cannot_attend','Session creator cannot check into own session');

-- #4 editing times re-windows the live QR.
SELECT lives_ok($$SELECT public.update_curriculum_session(current_setting('af.session')::uuid,'AF Class',
  now()+interval '2 hours', now()+interval '3 hours', ARRAY['d2000000-0000-4000-8000-000000000003']::uuid[])$$,'Session moved later');
RESET ROLE;
SELECT results_eq($$SELECT valid_from, expires_at FROM public.session_qr_tokens WHERE session_id=current_setting('af.session')::uuid AND revoked_at IS NULL$$,
  $$VALUES (now()+interval '90 minutes', now()+interval '210 minutes')$$,'Live QR window follows the new session times');
SELECT pg_temp.act('d2000000-0000-4000-8000-000000000002');
SELECT lives_ok($$SELECT public.update_curriculum_session(current_setting('af.session')::uuid,'AF Class',
  now()-interval '10 minutes', now()+interval '1 hour', ARRAY['d2000000-0000-4000-8000-000000000003']::uuid[])$$,'Session moved back');
SELECT pg_temp.act('d2000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.scan(current_setting('af.token')),'completed','The same QR keeps working after a time edit');

-- #5 un-marking completion clears completion_granted_at.
SELECT pg_temp.act('d2000000-0000-4000-8000-000000000003');
SELECT ok(public.is_session_teacher_of_learner('d2000000-0000-4000-8000-000000000011'),'Session teacher is related to attendee (module-agnostic)');
SELECT ok(NOT public.is_session_teacher_of_learner('d2000000-0000-4000-8000-000000000012'),'No relationship to a non-attendee');
SELECT lives_ok($$SELECT public.set_module_completion('d2000000-0000-4000-8000-000000000011','d2100000-0000-4000-8000-000000000001',false)$$,'Teacher un-marks completion');
RESET ROLE;
SELECT ok((SELECT completion_granted_at IS NULL FROM public.session_attendances WHERE learner_id='d2000000-0000-4000-8000-000000000011'),
  'Un-marking clears completion_granted_at so session counts stay accurate');
SELECT ok((SELECT scanned_at IS NOT NULL FROM public.session_attendances WHERE learner_id='d2000000-0000-4000-8000-000000000011'),
  'The check-in time itself is kept');
SELECT pg_temp.act('d2000000-0000-4000-8000-000000000011');
SELECT is(pg_temp.scan(current_setting('af.token')),'already_attended','Re-scan after un-marking stays idempotent');

-- #6 a legacy link-enrolment row is upgraded by the first QR scan.
RESET ROLE;
INSERT INTO public.session_attendances (session_id, learner_id, scanned_at, attendance_method, created_at)
VALUES (current_setting('af.session')::uuid, 'd2000000-0000-4000-8000-000000000012', now()-interval '1 day', 'legacy', now()-interval '1 day');
SELECT pg_temp.act('d2000000-0000-4000-8000-000000000012');
SELECT is(pg_temp.scan(current_setting('af.token')),'completed','Legacy enrolment does not block the first QR completion');
RESET ROLE;
SELECT results_eq($$SELECT attendance_method, scanned_at, manual_recorded_at FROM public.session_attendances WHERE learner_id='d2000000-0000-4000-8000-000000000012'$$,
  $$VALUES ('qr'::text, now(), now()-interval '1 day')$$,'QR check-in time recorded; legacy time kept');
SELECT pg_temp.act('d2000000-0000-4000-8000-000000000012');
SELECT is(pg_temp.scan(current_setting('af.token')),'already_attended','Legacy-upgraded row is idempotent afterwards');

SELECT * FROM finish();
ROLLBACK;
