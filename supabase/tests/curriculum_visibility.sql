-- Run against the local seeded database after curriculum_visibility migration.
BEGIN;

SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.modules WHERE id IN (
    '10000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000101')) <> 2 THEN
    RAISE EXCEPTION 'Learner cannot see baseline Track and Lesson';
  END IF;
END $$;

RESET ROLE;
UPDATE public.modules SET archived_at = now() WHERE id = '10000000-0000-0000-0000-000000000101';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.modules WHERE id = '10000000-0000-0000-0000-000000000101') THEN
    RAISE EXCEPTION 'Archived Lesson is visible to learner';
  END IF;
END $$;

RESET ROLE;
UPDATE public.modules SET archived_at = NULL WHERE id = '10000000-0000-0000-0000-000000000101';
UPDATE public.modules SET hidden_at = now() WHERE id = '10000000-0000-0000-0000-000000000001';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.modules WHERE id IN (
    '10000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000101')) THEN
    RAISE EXCEPTION 'Hidden Track or child Lesson is visible to learner';
  END IF;
END $$;

RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.modules WHERE id IN (
    '10000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000101')) <> 2 THEN
    RAISE EXCEPTION 'Curriculum admin cannot manage hidden Track and Lesson';
  END IF;
END $$;

ROLLBACK;
