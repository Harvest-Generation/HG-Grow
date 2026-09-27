-- READ ONLY. Run against the legacy production schema BEFORE role migration.
-- Export both result sets. They are review candidates, never automatic grants.
SELECT id AS user_id, email, full_name, is_active, deleted_at
FROM public.users WHERE role = 'teacher' ORDER BY email;

WITH module_evidence AS (
  SELECT teacher_id AS user_id, module_id, 'progress_assignment' AS source
  FROM public.learner_progress WHERE teacher_id IS NOT NULL
  UNION
  SELECT teacher_id, module_id, 'event_teacher' FROM public.events
  WHERE teacher_id IS NOT NULL AND deleted_at IS NULL
  UNION
  SELECT created_by, module_id, 'event_creator' FROM public.events WHERE deleted_at IS NULL
)
SELECT u.id AS user_id, u.email, m.id AS module_id, m.title,
       string_agg(DISTINCT e.source, ', ' ORDER BY e.source) AS evidence
FROM module_evidence e JOIN public.users u ON u.id=e.user_id
JOIN public.modules m ON m.id=e.module_id
WHERE u.role='teacher' AND u.is_active AND u.deleted_at IS NULL AND m.deleted_at IS NULL
GROUP BY u.id,u.email,m.id,m.title ORDER BY u.email,m.title;
-- Global teacher_assignments do not identify modules. Teachers with no evidence
-- must still be reviewed using the first result set; never grant every module.
