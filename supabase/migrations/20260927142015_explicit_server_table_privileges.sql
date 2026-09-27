-- New local Supabase installations may omit default DML grants for service_role.
-- Server actions already authorize before using it; RLS bypass alone does not
-- confer SQL privileges. Explicitly grant only the application's data tables.
BEGIN;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.users, public.learner_profiles, public.teacher_assignments,
  public.modules, public.module_versions, public.learner_progress,
  public.activity_logs, public.whatsapp_logs, public.events,
  public.event_attendances, public.categories
TO service_role;
-- app_private.authorization_state remains inaccessible even to service_role.
COMMIT;
