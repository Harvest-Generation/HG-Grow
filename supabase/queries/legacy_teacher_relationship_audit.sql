-- Read-only audit for legacy teacher relationship anomalies.
-- Run against production before deciding whether admins should remain valid
-- teacher assignees or whether specific rows should be reassigned/deactivated.

SELECT
  'teacher_assignments' AS source_table,
  ta.id AS relationship_id,
  ta.learner_id,
  learner.email AS learner_email,
  ta.teacher_id,
  teacher.email AS teacher_email,
  teacher.role AS teacher_role,
  teacher.is_active AS teacher_is_active,
  teacher.deleted_at AS teacher_deleted_at,
  ta.is_active AS relationship_is_active,
  ta.created_at
FROM public.teacher_assignments ta
JOIN public.users teacher ON teacher.id = ta.teacher_id
JOIN public.users learner ON learner.id = ta.learner_id
WHERE teacher.role <> 'teacher'
   OR teacher.is_active IS DISTINCT FROM TRUE
   OR teacher.deleted_at IS NOT NULL
ORDER BY teacher.role, teacher.deleted_at NULLS FIRST, ta.created_at;

SELECT
  'learner_progress' AS source_table,
  lp.id AS relationship_id,
  lp.learner_id,
  learner.email AS learner_email,
  lp.teacher_id,
  teacher.email AS teacher_email,
  teacher.role AS teacher_role,
  teacher.is_active AS teacher_is_active,
  teacher.deleted_at AS teacher_deleted_at,
  lp.module_id,
  modules.title AS module_title,
  lp.status,
  lp.updated_at
FROM public.learner_progress lp
LEFT JOIN public.users teacher ON teacher.id = lp.teacher_id
JOIN public.users learner ON learner.id = lp.learner_id
JOIN public.modules ON modules.id = lp.module_id
WHERE lp.teacher_id IS NOT NULL
  AND (
    teacher.id IS NULL
    OR teacher.role NOT IN ('teacher', 'admin')
    OR teacher.is_active IS DISTINCT FROM TRUE
    OR teacher.deleted_at IS NOT NULL
  )
ORDER BY teacher.role NULLS FIRST, teacher.deleted_at NULLS FIRST, lp.updated_at;

SELECT
  'events' AS source_table,
  events.id AS relationship_id,
  events.name AS event_name,
  events.teacher_id,
  teacher.email AS teacher_email,
  teacher.role AS teacher_role,
  teacher.is_active AS teacher_is_active,
  teacher.deleted_at AS teacher_deleted_at,
  events.created_by,
  creator.email AS creator_email,
  events.deleted_at AS event_deleted_at,
  events.created_at
FROM public.events
LEFT JOIN public.users teacher ON teacher.id = events.teacher_id
JOIN public.users creator ON creator.id = events.created_by
WHERE events.teacher_id IS NOT NULL
  AND (
    teacher.id IS NULL
    OR teacher.role NOT IN ('teacher', 'admin')
    OR teacher.is_active IS DISTINCT FROM TRUE
    OR teacher.deleted_at IS NOT NULL
  )
ORDER BY teacher.role NULLS FIRST, teacher.deleted_at NULLS FIRST, events.created_at;
