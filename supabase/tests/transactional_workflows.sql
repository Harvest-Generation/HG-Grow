BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS tests;
SELECT plan(28);

CREATE OR REPLACE FUNCTION tests.set_auth(test_user UUID)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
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

SELECT tests.clear_auth();

INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
VALUES
  ('30000000-0000-4000-8000-000000000001', 'tx-admin@example.test', NOW(), '{"full_name":"Admin"}'),
  ('30000000-0000-4000-8000-000000000002', 'tx-teacher@example.test', NOW(), '{"full_name":"Teacher"}'),
  ('30000000-0000-4000-8000-000000000003', 'tx-teacher2@example.test', NOW(), '{"full_name":"Other Teacher"}'),
  ('30000000-0000-4000-8000-000000000004', 'tx-learner@example.test', NOW(), '{"full_name":"Learner"}'),
  ('30000000-0000-4000-8000-000000000005', 'tx-learner2@example.test', NOW(), '{"full_name":"Learner Two"}')
ON CONFLICT (id) DO NOTHING;

UPDATE public.users SET role = 'admin' WHERE id = '30000000-0000-4000-8000-000000000001';
UPDATE public.users SET role = 'teacher' WHERE id IN ('30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003');

INSERT INTO public.teacher_assignments (teacher_id, learner_id, assigned_by, is_active)
VALUES ('30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', TRUE)
ON CONFLICT (teacher_id, learner_id) DO UPDATE SET is_active = TRUE;

SELECT tests.set_auth('30000000-0000-4000-8000-000000000001');
SELECT lives_ok(
  $$ SELECT public.create_module_atomic('30000000-0000-4000-8000-000000000001', 'Track A', 'T-A', 'Track', 30, 7, NULL) $$,
  'admin can create a root module atomically'
);
SELECT lives_ok(
  $$ SELECT public.create_module_atomic('30000000-0000-4000-8000-000000000001', 'Track B', 'T-B', 'Track', 30, 7, NULL) $$,
  'admin can create a second root module atomically'
);

SELECT is(
  (SELECT COUNT(DISTINCT module_order)::INT FROM public.modules WHERE title IN ('Track A', 'Track B')),
  2,
  'atomic module create allocates distinct order values'
);

SELECT lives_ok(
  $$ SELECT public.reorder_modules_atomic(
    '30000000-0000-4000-8000-000000000001',
    NULL,
    ARRAY(
      SELECT id FROM public.modules
      WHERE deleted_at IS NULL AND parent_id IS NULL
      ORDER BY module_order DESC
    )
  ) $$,
  'admin can reorder a complete module scope'
);

SELECT throws_ok(
  $$ SELECT public.reorder_modules_atomic(
    '30000000-0000-4000-8000-000000000001',
    NULL,
    ARRAY[
      (SELECT id FROM public.modules WHERE title = 'Track A' LIMIT 1),
      (SELECT id FROM public.modules WHERE title = 'Track A' LIMIT 1)
    ]::UUID[]
  ) $$,
  NULL,
  'duplicate reorder IDs are rejected'
);

INSERT INTO public.modules (id, title, is_published, created_by, reminder_days)
VALUES ('31000000-0000-4000-8000-000000000001', 'Event Module', TRUE, '30000000-0000-4000-8000-000000000001', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.events (id, name, module_id, created_by, teacher_id, end_date)
VALUES ('32000000-0000-4000-8000-000000000001', 'Open Event', '31000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', NOW() + INTERVAL '1 day')
ON CONFLICT (id) DO NOTHING;

SELECT tests.set_auth('30000000-0000-4000-8000-000000000004');
SELECT lives_ok(
  $$ SELECT public.enroll_in_event_atomic('30000000-0000-4000-8000-000000000004', '32000000-0000-4000-8000-000000000001') $$,
  'learner can enroll in an open event'
);
SELECT lives_ok(
  $$ SELECT public.enroll_in_event_atomic('30000000-0000-4000-8000-000000000004', '32000000-0000-4000-8000-000000000001') $$,
  'repeated event enrollment is idempotent'
);
SELECT is(
  (SELECT COUNT(*)::INT FROM public.event_attendances WHERE event_id = '32000000-0000-4000-8000-000000000001' AND learner_id = '30000000-0000-4000-8000-000000000004'),
  1,
  'event enrollment creates one attendance row'
);
SELECT is(
  (SELECT COUNT(*)::INT FROM public.learner_progress WHERE learner_id = '30000000-0000-4000-8000-000000000004' AND module_id = '31000000-0000-4000-8000-000000000001'),
  1,
  'event enrollment creates one progress row'
);

INSERT INTO public.events (id, name, module_id, created_by, teacher_id, end_date)
VALUES ('32000000-0000-4000-8000-000000000002', 'Expired Event', '31000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', NOW() - INTERVAL '1 day')
ON CONFLICT (id) DO NOTHING;
SELECT throws_ok(
  $$ SELECT public.enroll_in_event_atomic('30000000-0000-4000-8000-000000000004', '32000000-0000-4000-8000-000000000002') $$,
  NULL,
  'expired event enrollment is rejected'
);

SELECT tests.set_auth('30000000-0000-4000-8000-000000000002');
SELECT lives_ok(
  $$ SELECT public.add_learners_to_event_atomic(
    '30000000-0000-4000-8000-000000000002',
    '32000000-0000-4000-8000-000000000001',
    ARRAY['30000000-0000-4000-8000-000000000005']::UUID[]
  ) $$,
  'assigned event teacher can bulk add learners atomically'
);
SELECT throws_ok(
  $$ SELECT public.add_learners_to_event_atomic(
    '30000000-0000-4000-8000-000000000003',
    '32000000-0000-4000-8000-000000000001',
    ARRAY['30000000-0000-4000-8000-000000000005']::UUID[]
  ) $$,
  NULL,
  'unrelated teacher cannot bulk add learners'
);

SELECT lives_ok(
  $$ SELECT public.start_module_atomic('30000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000001') $$,
  'start transition is idempotent for existing progress'
);
SELECT is(
  (SELECT status FROM public.learner_progress WHERE learner_id = '30000000-0000-4000-8000-000000000004' AND module_id = '31000000-0000-4000-8000-000000000001'),
  'in_progress',
  'start keeps in-progress state'
);
SELECT lives_ok(
  $$ SELECT public.complete_module_atomic('30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000001') $$,
  'assigned teacher can complete learner progress'
);
SELECT lives_ok(
  $$ SELECT public.complete_module_atomic('30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000001') $$,
  'complete transition is idempotent'
);
SELECT is(
  (SELECT completed_at IS NOT NULL FROM public.learner_progress WHERE learner_id = '30000000-0000-4000-8000-000000000004' AND module_id = '31000000-0000-4000-8000-000000000001'),
  TRUE,
  'completed progress has completed timestamp'
);
SELECT throws_ok(
  $$ SELECT public.complete_module_atomic('30000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000001') $$,
  NULL,
  'unrelated teacher cannot complete learner progress'
);
SELECT lives_ok(
  $$ SELECT public.reopen_module_atomic('30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000001') $$,
  'assigned teacher can reopen completed progress'
);
SELECT is(
  (SELECT status FROM public.learner_progress WHERE learner_id = '30000000-0000-4000-8000-000000000004' AND module_id = '31000000-0000-4000-8000-000000000001'),
  'in_progress',
  'reopen returns progress to in_progress'
);
SELECT lives_ok(
  $$ SELECT public.save_reflection_atomic('30000000-0000-4000-8000-000000000004', '31000000-0000-4000-8000-000000000001', 'Reflection') $$,
  'learner can save own reflection atomically'
);

UPDATE public.learner_progress
SET started_at = NOW() - INTERVAL '2 days', last_reminded_at = NULL
WHERE learner_id = '30000000-0000-4000-8000-000000000004'
  AND module_id = '31000000-0000-4000-8000-000000000001';

SELECT is(
  (SELECT COUNT(*)::INT FROM public.claim_due_module_reminders(10, '33000000-0000-4000-8000-000000000001')),
  1,
  'first reminder claim gets one due reminder'
);
SELECT is(
  (SELECT COUNT(*)::INT FROM public.claim_due_module_reminders(10, '33000000-0000-4000-8000-000000000002')),
  0,
  'second concurrent reminder claim gets no duplicate reminder'
);
SELECT lives_ok(
  $$ SELECT public.mark_reminder_sent((SELECT id FROM public.reminder_deliveries LIMIT 1)) $$,
  'marking reminder sent updates delivery and progress'
);
SELECT is(
  (SELECT status FROM public.reminder_deliveries LIMIT 1),
  'sent',
  'reminder delivery is sent after success'
);
SELECT is(
  (SELECT last_reminded_at IS NOT NULL FROM public.learner_progress WHERE learner_id = '30000000-0000-4000-8000-000000000004' AND module_id = '31000000-0000-4000-8000-000000000001'),
  TRUE,
  'successful reminder updates last_reminded_at'
);

SELECT throws_ok(
  $$ INSERT INTO public.learner_progress (learner_id, module_id, status, completed_at)
     VALUES ('30000000-0000-4000-8000-000000000005', '31000000-0000-4000-8000-000000000001', 'completed', NOW()) $$,
  NULL,
  'progress timestamp invariant rejects invalid completed state'
);

SELECT * FROM finish();
ROLLBACK;
