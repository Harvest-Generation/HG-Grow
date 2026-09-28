BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- S Super Admin, J John (manage_sessions + HG101/HG102), K Sarah (HG101 only,
-- teaching-only), U unrelated Admin, V tracking Admin, L learner.
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
 ('e3000000-0000-4000-8000-000000000001','p3-super@test.invalid',now(),'{"full_name":"P3 Super"}'),
 ('e3000000-0000-4000-8000-000000000002','p3-john@test.invalid',now(),'{"full_name":"John Tan"}'),
 ('e3000000-0000-4000-8000-000000000003','p3-sarah@test.invalid',now(),'{"full_name":"Sarah Lim"}'),
 ('e3000000-0000-4000-8000-000000000004','p3-unrelated@test.invalid',now(),'{"full_name":"P3 Unrelated"}'),
 ('e3000000-0000-4000-8000-000000000005','p3-tracker@test.invalid',now(),'{"full_name":"P3 Tracker"}'),
 ('e3000000-0000-4000-8000-000000000011','p3-learner@test.invalid',now(),'{"full_name":"P3 Learner"}');
UPDATE public.users SET role='super_admin' WHERE id='e3000000-0000-4000-8000-000000000001';
UPDATE public.users SET role='admin' WHERE id IN ('e3000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000003',
  'e3000000-0000-4000-8000-000000000004','e3000000-0000-4000-8000-000000000005');
INSERT INTO public.modules (id, parent_id, title, module_code, is_published) VALUES
 ('e3100000-0000-4000-8000-000000000001', NULL, 'P3 Foundations', NULL, true),
 ('e3100000-0000-4000-8000-000000000002', NULL, 'P3 Discipleship', NULL, true);
INSERT INTO public.modules (id, parent_id, title, module_code, is_published) VALUES
 ('e3100000-0000-4000-8000-000000000101','e3100000-0000-4000-8000-000000000001','Salvation','HG101',true),
 ('e3100000-0000-4000-8000-000000000102','e3100000-0000-4000-8000-000000000001','Water Baptism','HG102',true),
 ('e3100000-0000-4000-8000-000000000103','e3100000-0000-4000-8000-000000000001','Holy Spirit','HG103',true),
 ('e3100000-0000-4000-8000-000000000201','e3100000-0000-4000-8000-000000000002','Prayer','HG201',true);

CREATE FUNCTION pg_temp.act(actor uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated;

-- ---------------------------------------------------- permission grants
SELECT pg_temp.act('e3000000-0000-4000-8000-000000000002');
SELECT throws_ok($$INSERT INTO public.admin_permissions(user_id,permission,granted_by) VALUES ('e3000000-0000-4000-8000-000000000002','manage_sessions','e3000000-0000-4000-8000-000000000001')$$,
  NULL,NULL,'Admin cannot grant system permissions');
SELECT throws_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by) VALUES ('e3000000-0000-4000-8000-000000000002','e3100000-0000-4000-8000-000000000101','e3000000-0000-4000-8000-000000000001')$$,
  NULL,NULL,'Admin cannot grant teaching permissions');

SELECT pg_temp.act('e3000000-0000-4000-8000-000000000001');
SELECT throws_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by) VALUES ('e3000000-0000-4000-8000-000000000002','e3100000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000001')$$,
  '23514','Teaching permissions can only be granted for a Module within a Track','A parent Track cannot receive a teaching grant');
-- "Select all modules in Foundations" is one multi-row insert of individual Modules.
SELECT lives_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by)
  SELECT 'e3000000-0000-4000-8000-000000000002', id, 'e3000000-0000-4000-8000-000000000001' FROM public.modules
  WHERE parent_id = 'e3100000-0000-4000-8000-000000000001' AND module_code IN ('HG101','HG102')$$,'Super Admin bulk-grants HG101 and HG102');
SELECT is((SELECT array_agg(m.module_code::text ORDER BY m.module_code) FROM public.module_teaching_permissions g JOIN public.modules m ON m.id=g.module_id
  WHERE g.user_id='e3000000-0000-4000-8000-000000000002'), ARRAY['HG101','HG102'],'Bulk selection stores individual Module rows only');
SELECT throws_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by)
  SELECT 'e3000000-0000-4000-8000-000000000003', id, 'e3000000-0000-4000-8000-000000000001' FROM public.modules WHERE id IN
  ('e3100000-0000-4000-8000-000000000101','e3100000-0000-4000-8000-000000000001')$$,
  '23514',NULL,'A bulk grant containing a Track is rejected atomically');
SELECT is((SELECT count(*)::int FROM public.module_teaching_permissions WHERE user_id='e3000000-0000-4000-8000-000000000003'),0,
  'No partial grants after a rejected bulk grant');
SELECT lives_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by) VALUES ('e3000000-0000-4000-8000-000000000003','e3100000-0000-4000-8000-000000000101','e3000000-0000-4000-8000-000000000001')$$,
  'Super Admin grants Sarah HG101 only');
SELECT lives_ok($$INSERT INTO public.admin_permissions(user_id,permission,granted_by) VALUES
  ('e3000000-0000-4000-8000-000000000002','manage_sessions','e3000000-0000-4000-8000-000000000001'),
  ('e3000000-0000-4000-8000-000000000004','manage_sessions','e3000000-0000-4000-8000-000000000001'),
  ('e3000000-0000-4000-8000-000000000005','view_session_tracking','e3000000-0000-4000-8000-000000000001')$$,'Super Admin grants system permissions');
SELECT lives_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by) VALUES ('e3000000-0000-4000-8000-000000000004','e3100000-0000-4000-8000-000000000101','e3000000-0000-4000-8000-000000000001')$$,
  'Unrelated Admin also teaches HG101');
RESET ROLE;
UPDATE public.modules SET deleted_at=now() WHERE id='e3100000-0000-4000-8000-000000000201';
SELECT throws_ok($$INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by) VALUES ('e3000000-0000-4000-8000-000000000002','e3100000-0000-4000-8000-000000000201','e3000000-0000-4000-8000-000000000001')$$,
  '23514',NULL,'Deleted Modules cannot receive teaching grants');
UPDATE public.modules SET deleted_at=NULL WHERE id='e3100000-0000-4000-8000-000000000201';

-- ------------------------------------------------ teach vs host semantics
SELECT pg_temp.act('e3000000-0000-4000-8000-000000000002');
SELECT ok(public.can_teach_module('e3100000-0000-4000-8000-000000000101'),'John may teach HG101');
SELECT ok(public.can_teach_module('e3100000-0000-4000-8000-000000000102'),'John may teach HG102');
SELECT ok(NOT public.can_teach_module('e3100000-0000-4000-8000-000000000103'),'John may not teach HG103');
SELECT ok(NOT public.can_teach_module('e3100000-0000-4000-8000-000000000001'),'No teaching is inherited from the Track');
SELECT lives_ok($$SELECT set_config('p3.session', public.create_curriculum_session('e3100000-0000-4000-8000-000000000101','HG101 Class',now()-interval '10 minutes',now()+interval '1 hour',
  ARRAY['e3000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000003']::uuid[])::text, true)$$,
  'manage_sessions + HG101 hosts HG101, assigning teaching-only Sarah');
SELECT throws_ok($$SELECT public.create_curriculum_session('e3100000-0000-4000-8000-000000000103','HG103',now(),now()+interval '1 hour',ARRAY['e3000000-0000-4000-8000-000000000002']::uuid[])$$,
  '42501','Module teaching permission required','manage_sessions without HG103 cannot host HG103');
SELECT throws_ok($$SELECT public.create_curriculum_session('e3100000-0000-4000-8000-000000000101','Wrong teacher',now(),now()+interval '1 hour',ARRAY['e3000000-0000-4000-8000-000000000005']::uuid[])$$,
  '23514',NULL,'Admins without the exact Module grant cannot be assigned');
SELECT throws_ok($$SELECT * FROM public.list_session_teacher_candidates('e3100000-0000-4000-8000-000000000001')$$,'42501',NULL,
  'Teacher candidates cannot be listed for a Track');
SELECT is((SELECT array_agg(candidate_name ORDER BY candidate_name) FROM public.list_session_teacher_candidates('e3100000-0000-4000-8000-000000000102')
  WHERE candidate_name NOT LIKE 'System%' AND candidate_name <> 'P3 Super'), ARRAY['John Tan'],'HG102 candidates: only Admins granted HG102 (plus Super Admins)');

SELECT pg_temp.act('e3000000-0000-4000-8000-000000000003');
SELECT ok(public.can_teach_module('e3100000-0000-4000-8000-000000000101'),'Sarah may teach HG101');
SELECT throws_ok($$SELECT public.create_curriculum_session('e3100000-0000-4000-8000-000000000101','Sarah hosts',now(),now()+interval '1 hour',ARRAY['e3000000-0000-4000-8000-000000000003']::uuid[])$$,
  '42501','Permission required: manage_sessions','Teaching-only Admin cannot create a session');

-- ------------------------------------------------------- session visibility
SELECT ok(public.is_session_teacher(current_setting('p3.session')::uuid),'Sarah is assigned to the HG101 session');
SELECT is((SELECT count(*)::int FROM public.curriculum_sessions WHERE id=current_setting('p3.session')::uuid),1,'Teaching-only Admin can see her assigned session');
SELECT ok(NOT public.is_session_manager(current_setting('p3.session')::uuid),'Teaching-only Admin does not manage it');
SELECT throws_ok($$SELECT public.update_curriculum_session(current_setting('p3.session')::uuid,'Edit',now(),now()+interval '1 hour',ARRAY['e3000000-0000-4000-8000-000000000003']::uuid[])$$,
  '42501',NULL,'Teaching-only Admin cannot edit');
SELECT throws_ok($$SELECT * FROM public.issue_session_qr_token(current_setting('p3.session')::uuid)$$,'42501',NULL,'Teaching-only Admin cannot manage QR');
SELECT throws_ok($$SELECT public.close_curriculum_session(current_setting('p3.session')::uuid,'cancelled')$$,'42501',NULL,'Teaching-only Admin cannot cancel');
SELECT throws_ok($$SELECT public.add_session_attendees(current_setting('p3.session')::uuid,ARRAY['e3000000-0000-4000-8000-000000000011']::uuid[])$$,'42501',NULL,
  'Teaching-only Admin cannot add attendance');
SELECT is((SELECT count(*)::int FROM public.session_qr_tokens),0,'Teaching-only Admin cannot see QR metadata');

SELECT pg_temp.act('e3000000-0000-4000-8000-000000000004');
SELECT is((SELECT count(*)::int FROM public.curriculum_sessions WHERE id=current_setting('p3.session')::uuid),0,'Unrelated Admin cannot see the session');
SELECT is((SELECT count(*)::int FROM public.session_attendances WHERE session_id=current_setting('p3.session')::uuid),0,'Unrelated Admin cannot see attendance');
SELECT pg_temp.act('e3000000-0000-4000-8000-000000000005');
SELECT is((SELECT count(*)::int FROM public.curriculum_sessions WHERE id=current_setting('p3.session')::uuid),1,'view_session_tracking grants read-only visibility');
SELECT ok(NOT public.is_session_manager(current_setting('p3.session')::uuid),'Tracking visibility never grants management');

SELECT pg_temp.act('e3000000-0000-4000-8000-000000000002');
SELECT set_config('p3.token', (SELECT token FROM public.issue_session_qr_token(current_setting('p3.session')::uuid)), true);
SELECT pg_temp.act('e3000000-0000-4000-8000-000000000001');
SELECT ok(public.is_session_manager(current_setting('p3.session')::uuid),'Super Admin manages every session');
SELECT ok(public.can_teach_module('e3100000-0000-4000-8000-000000000103'),'Super Admin teaches every Module');
SELECT throws_ok($$SELECT public.create_curriculum_session('e3100000-0000-4000-8000-000000000002','Track session',now(),now()+interval '1 hour',ARRAY['e3000000-0000-4000-8000-000000000001']::uuid[])$$,
  '23514','Sessions must belong to a Module, not a Track','Even a Super Admin cannot create a session on a Track');

-- ------------------------------------------- learner provenance (historical)
SELECT pg_temp.act('e3000000-0000-4000-8000-000000000011');
SELECT is(public.scan_session_qr(current_setting('p3.token'))->>'result','completed','Learner completes HG101 by QR');
SELECT is(jsonb_array_length(public.get_my_completions()),1,'One completed Module');
SELECT is(public.get_my_completions()->0->'teachers','["John Tan", "Sarah Lim"]'::jsonb,'Provenance lists every session teacher');
SELECT is(public.get_my_completions()->0->'session'->>'title','HG101 Class','Provenance names the source session');
RESET ROLE;
-- Grants removed and a teacher demoted later: history must not change.
DELETE FROM public.module_teaching_permissions WHERE user_id='e3000000-0000-4000-8000-000000000003';
UPDATE public.users SET role='user' WHERE id='e3000000-0000-4000-8000-000000000003';
-- A legacy progress row attached to a Track row must never appear as a completion.
INSERT INTO public.learner_progress (learner_id, module_id, status, started_at, completed_at, completion_method)
VALUES ('e3000000-0000-4000-8000-000000000011','e3100000-0000-4000-8000-000000000001','completed',now(),now(),'migration');
SELECT pg_temp.act('e3000000-0000-4000-8000-000000000011');
SELECT is(public.get_my_completions()->0->'teachers','["John Tan", "Sarah Lim"]'::jsonb,'Provenance survives grant removal and demotion');
SELECT is(jsonb_array_length(public.get_my_completions()),1,'Track rows are never reported as completed Modules');
RESET ROLE;

-- --------------------------------------------------------- hierarchy guard
SELECT throws_ok($$UPDATE public.modules SET parent_id=NULL WHERE id='e3100000-0000-4000-8000-000000000101'$$,'23514',NULL,
  'A Module with grants or sessions cannot become a Track');
SELECT throws_ok($$INSERT INTO public.modules (parent_id, title) VALUES ('e3100000-0000-4000-8000-000000000101','Nested')$$,'23514',NULL,
  'Modules cannot be nested under Modules');
SELECT throws_ok($$UPDATE public.modules SET parent_id='e3100000-0000-4000-8000-000000000002' WHERE id='e3100000-0000-4000-8000-000000000001'$$,'23514',NULL,
  'A Track with Modules cannot be moved into another Track');
SELECT lives_ok($$UPDATE public.modules SET parent_id='e3100000-0000-4000-8000-000000000002' WHERE id='e3100000-0000-4000-8000-000000000103'$$,
  'A Module without grants/sessions may move between Tracks');

SELECT * FROM finish();
ROLLBACK;
