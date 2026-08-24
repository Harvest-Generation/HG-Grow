-- Database truth and complete RLS matrix for application tables.
-- This migration intentionally tightens direct authenticated access and keeps
-- privileged cross-user mutations behind server-side authorization/service role.

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.module_versions
  ADD CONSTRAINT module_versions_language_check CHECK (language IN ('en', 'zh'));

UPDATE public.module_versions
SET language = 'zh'
WHERE storage_path LIKE '%/zh/%' AND language = 'en';

CREATE UNIQUE INDEX IF NOT EXISTS idx_module_versions_module_language_version
  ON public.module_versions(module_id, language, version);

CREATE UNIQUE INDEX IF NOT EXISTS idx_module_versions_one_current_per_language
  ON public.module_versions(module_id, language)
  WHERE is_current = TRUE;

CREATE INDEX IF NOT EXISTS idx_module_versions_module_language_current
  ON public.module_versions(module_id, language, is_current);

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher_active
  ON public.teacher_assignments(teacher_id, is_active);

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_learner_active
  ON public.teacher_assignments(learner_id, is_active);

CREATE INDEX IF NOT EXISTS idx_learner_progress_teacher
  ON public.learner_progress(teacher_id);

CREATE INDEX IF NOT EXISTS idx_learner_progress_learner_status
  ON public.learner_progress(learner_id, status);

CREATE INDEX IF NOT EXISTS idx_learner_progress_module_status
  ON public.learner_progress(module_id, status);

CREATE INDEX IF NOT EXISTS idx_event_attendances_event_learner
  ON public.event_attendances(event_id, learner_id);

CREATE INDEX IF NOT EXISTS idx_event_attendances_learner
  ON public.event_attendances(learner_id);

CREATE INDEX IF NOT EXISTS idx_events_created_by
  ON public.events(created_by);

CREATE OR REPLACE FUNCTION public.is_assigned_teacher(target_learner_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_teacher()
    AND EXISTS (
      SELECT 1
      FROM public.teacher_assignments
      WHERE teacher_id = auth.uid()
        AND learner_id = target_learner_id
        AND is_active = TRUE
    );
$$;

CREATE OR REPLACE FUNCTION public.is_event_manager(target_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.events
      WHERE id = target_event_id
        AND deleted_at IS NULL
        AND (created_by = auth.uid() OR teacher_id = auth.uid())
        AND public.is_teacher()
    );
$$;

-- Keep role-changing writes outside direct user clients.
REVOKE UPDATE ON public.users FROM anon;
REVOKE UPDATE ON public.users FROM authenticated;
GRANT SELECT ON public.users TO authenticated;
GRANT UPDATE (full_name, phone, avatar_url) ON public.users TO authenticated;

DROP POLICY IF EXISTS "users: read own" ON public.users;
CREATE POLICY "users: read own" ON public.users
  FOR SELECT
  USING (auth.uid() = id AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "users: admin read all" ON public.users;
CREATE POLICY "users: admin read all" ON public.users
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "users: teacher read assigned" ON public.users;
CREATE POLICY "users: teacher read assigned" ON public.users
  FOR SELECT
  USING (
    public.is_assigned_teacher(id)
    AND is_active = TRUE
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "users: admin update" ON public.users;
CREATE POLICY "users: admin update" ON public.users
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "users: self update safe profile fields" ON public.users;
CREATE POLICY "users: self update safe profile fields" ON public.users
  FOR UPDATE
  USING (auth.uid() = id AND public.is_active_app_user(auth.uid()))
  WITH CHECK (auth.uid() = id AND public.is_active_app_user(auth.uid()));

-- learner_profiles.notes is private teacher/admin data. Do not grant that
-- column to direct authenticated clients; privileged server code may still use
-- the service role after authorization.
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.learner_profiles FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.learner_profiles FROM authenticated;
GRANT SELECT (
  id,
  user_id,
  baptism_date,
  cohort_label,
  whatsapp_opt_in,
  assigned_teacher_name,
  created_at,
  updated_at
) ON public.learner_profiles TO authenticated;
GRANT INSERT (user_id, baptism_date, whatsapp_opt_in) ON public.learner_profiles TO authenticated;
GRANT UPDATE (baptism_date, whatsapp_opt_in) ON public.learner_profiles TO authenticated;

DROP POLICY IF EXISTS "learner_profiles: read own" ON public.learner_profiles;
CREATE POLICY "learner_profiles: read own" ON public.learner_profiles
  FOR SELECT
  USING (user_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "learner_profiles: teacher read assigned" ON public.learner_profiles;
CREATE POLICY "learner_profiles: teacher read assigned" ON public.learner_profiles
  FOR SELECT
  USING (public.is_assigned_teacher(user_id));

DROP POLICY IF EXISTS "learner_profiles: admin read all" ON public.learner_profiles;
CREATE POLICY "learner_profiles: admin read all" ON public.learner_profiles
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "learner_profiles: insert own" ON public.learner_profiles;
CREATE POLICY "learner_profiles: insert own" ON public.learner_profiles
  FOR INSERT
  WITH CHECK (user_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "learner_profiles: update own" ON public.learner_profiles;
CREATE POLICY "learner_profiles: update own safe fields" ON public.learner_profiles
  FOR UPDATE
  USING (user_id = auth.uid() AND public.is_active_app_user(auth.uid()))
  WITH CHECK (user_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "learner_profiles: admin insert" ON public.learner_profiles;
DROP POLICY IF EXISTS "learner_profiles: admin update all" ON public.learner_profiles;
CREATE POLICY "learner_profiles: admin all" ON public.learner_profiles
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_assignments TO authenticated;
DROP POLICY IF EXISTS "teacher_assignments: admin read all" ON public.teacher_assignments;
DROP POLICY IF EXISTS "teacher_assignments: teacher read own" ON public.teacher_assignments;
DROP POLICY IF EXISTS "teacher_assignments: learner read own" ON public.teacher_assignments;
CREATE POLICY "teacher_assignments: learner read own" ON public.teacher_assignments
  FOR SELECT
  USING (learner_id = auth.uid() AND public.is_active_app_user(auth.uid()));
CREATE POLICY "teacher_assignments: teacher read own" ON public.teacher_assignments
  FOR SELECT
  USING (teacher_id = auth.uid() AND public.is_teacher());
CREATE POLICY "teacher_assignments: admin all" ON public.teacher_assignments
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.modules TO authenticated;
DROP POLICY IF EXISTS "modules: read published" ON public.modules;
CREATE POLICY "modules: read published" ON public.modules
  FOR SELECT
  USING (
    public.is_active_app_user(auth.uid())
    AND is_published = TRUE
    AND deleted_at IS NULL
  );
DROP POLICY IF EXISTS "modules: admin all" ON public.modules;
CREATE POLICY "modules: admin all" ON public.modules
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_versions TO authenticated;
DROP POLICY IF EXISTS "module_versions: read current published" ON public.module_versions;
CREATE POLICY "module_versions: read current published" ON public.module_versions
  FOR SELECT
  USING (
    public.is_active_app_user(auth.uid())
    AND is_current = TRUE
    AND EXISTS (
      SELECT 1
      FROM public.modules
      WHERE modules.id = module_versions.module_id
        AND modules.is_published = TRUE
        AND modules.deleted_at IS NULL
    )
  );
DROP POLICY IF EXISTS "module_versions: admin all" ON public.module_versions;
CREATE POLICY "module_versions: admin all" ON public.module_versions
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Learners can read own progress and directly save only reflection notes.
-- Starting/completion transitions use server actions/service role for now.
REVOKE INSERT, UPDATE, DELETE ON public.learner_progress FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.learner_progress FROM authenticated;
GRANT SELECT ON public.learner_progress TO authenticated;
GRANT UPDATE (notes) ON public.learner_progress TO authenticated;

DROP POLICY IF EXISTS "progress: learner own" ON public.learner_progress;
CREATE POLICY "progress: learner own" ON public.learner_progress
  FOR SELECT
  USING (learner_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "progress: teacher assigned" ON public.learner_progress;
CREATE POLICY "progress: teacher assigned" ON public.learner_progress
  FOR SELECT
  USING (
    public.is_assigned_teacher(learner_id)
    OR (teacher_id = auth.uid() AND public.is_teacher())
  );

DROP POLICY IF EXISTS "progress: admin all" ON public.learner_progress;
CREATE POLICY "progress: admin all" ON public.learner_progress
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "progress: learner update own notes" ON public.learner_progress;
CREATE POLICY "progress: learner update own notes" ON public.learner_progress
  FOR UPDATE
  USING (learner_id = auth.uid() AND public.is_active_app_user(auth.uid()))
  WITH CHECK (learner_id = auth.uid() AND public.is_active_app_user(auth.uid()));

-- No direct activity INSERT. Use log_activity_for_user(), which pins the actor
-- to either self, admin, or assigned teacher.
REVOKE INSERT, UPDATE, DELETE ON public.activity_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.activity_logs FROM authenticated;
GRANT SELECT ON public.activity_logs TO authenticated;

DROP POLICY IF EXISTS "activity_logs: user read own" ON public.activity_logs;
CREATE POLICY "activity_logs: user read own" ON public.activity_logs
  FOR SELECT
  USING (user_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "activity_logs: teacher read assigned" ON public.activity_logs;
CREATE POLICY "activity_logs: teacher read assigned" ON public.activity_logs
  FOR SELECT
  USING (public.is_assigned_teacher(user_id));

DROP POLICY IF EXISTS "activity_logs: admin all" ON public.activity_logs;
CREATE POLICY "activity_logs: admin all" ON public.activity_logs
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.log_activity_for_user(
  target_user_id UUID,
  activity activity_event,
  target_entity_type TEXT DEFAULT NULL,
  target_entity_id UUID DEFAULT NULL,
  activity_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted_id UUID;
BEGIN
  IF NOT public.is_active_app_user(auth.uid()) THEN
    RAISE EXCEPTION 'inactive or unauthenticated user cannot log activity';
  END IF;

  IF target_user_id <> auth.uid()
     AND NOT public.is_admin()
     AND NOT public.is_assigned_teacher(target_user_id) THEN
    RAISE EXCEPTION 'not authorized to log activity for target user';
  END IF;

  INSERT INTO public.activity_logs (
    user_id,
    event,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    target_user_id,
    activity,
    target_entity_type,
    target_entity_id,
    COALESCE(activity_metadata, '{}'::JSONB)
  )
  RETURNING id INTO inserted_id;

  RETURN inserted_id;
END;
$$;

REVOKE ALL ON FUNCTION public.log_activity_for_user(UUID, activity_event, TEXT, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_activity_for_user(UUID, activity_event, TEXT, UUID, JSONB) TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_logs TO authenticated;
DROP POLICY IF EXISTS "whatsapp_logs: recipient read own" ON public.whatsapp_logs;
CREATE POLICY "whatsapp_logs: recipient read own" ON public.whatsapp_logs
  FOR SELECT
  USING (recipient_id = auth.uid() AND public.is_active_app_user(auth.uid()));
DROP POLICY IF EXISTS "whatsapp_logs: admin all" ON public.whatsapp_logs;
CREATE POLICY "whatsapp_logs: admin all" ON public.whatsapp_logs
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
DROP POLICY IF EXISTS "Admins can manage events" ON public.events;
DROP POLICY IF EXISTS "Teachers can manage their own events" ON public.events;
DROP POLICY IF EXISTS "Learners can view events" ON public.events;
CREATE POLICY "events: active users read open events" ON public.events
  FOR SELECT
  USING (public.is_active_app_user(auth.uid()) AND deleted_at IS NULL);
CREATE POLICY "events: teacher manage assigned" ON public.events
  USING (
    public.is_teacher()
    AND deleted_at IS NULL
    AND (created_by = auth.uid() OR teacher_id = auth.uid())
  )
  WITH CHECK (
    public.is_teacher()
    AND (created_by = auth.uid() OR teacher_id = auth.uid())
  );
CREATE POLICY "events: admin all" ON public.events
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_attendances TO authenticated;
DROP POLICY IF EXISTS "Admins can manage event_attendances" ON public.event_attendances;
DROP POLICY IF EXISTS "Teachers can view attendances for their events" ON public.event_attendances;
DROP POLICY IF EXISTS "Learners can view their own attendances" ON public.event_attendances;
DROP POLICY IF EXISTS "Learners can insert their own attendances" ON public.event_attendances;
CREATE POLICY "event_attendances: learner read own" ON public.event_attendances
  FOR SELECT
  USING (learner_id = auth.uid() AND public.is_active_app_user(auth.uid()));
CREATE POLICY "event_attendances: learner enroll self" ON public.event_attendances
  FOR INSERT
  WITH CHECK (
    learner_id = auth.uid()
    AND public.is_active_app_user(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.events
      WHERE events.id = event_attendances.event_id
        AND events.deleted_at IS NULL
        AND (events.end_date IS NULL OR events.end_date >= NOW())
    )
  );
CREATE POLICY "event_attendances: manager read/manage" ON public.event_attendances
  USING (public.is_event_manager(event_id))
  WITH CHECK (public.is_event_manager(event_id));
CREATE POLICY "event_attendances: admin all" ON public.event_attendances
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
DROP POLICY IF EXISTS "categories: active read" ON public.categories;
CREATE POLICY "categories: active read" ON public.categories
  FOR SELECT
  USING (public.is_active_app_user(auth.uid()));
DROP POLICY IF EXISTS "categories: admin all" ON public.categories;
CREATE POLICY "categories: admin all" ON public.categories
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Storage buckets:
-- study-notes: modules/{module_id}/{language}/{version}/{filename}
-- avatars: optional public avatar objects scoped by auth uid folder.
DROP POLICY IF EXISTS "storage: authenticated read" ON storage.objects;
DROP POLICY IF EXISTS "storage: admin write" ON storage.objects;
CREATE POLICY "storage: study notes read accessible current version"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'study-notes'
    AND public.is_active_app_user(auth.uid())
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.module_versions
        JOIN public.modules ON modules.id = module_versions.module_id
        WHERE module_versions.storage_path = storage.objects.name
          AND module_versions.is_current = TRUE
          AND modules.is_published = TRUE
          AND modules.deleted_at IS NULL
      )
    )
  );

CREATE POLICY "storage: study notes admin insert"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'study-notes'
    AND public.is_admin()
    AND name LIKE 'modules/%'
  );

CREATE POLICY "storage: study notes admin update"
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'study-notes' AND public.is_admin())
  WITH CHECK (bucket_id = 'study-notes' AND public.is_admin());

CREATE POLICY "storage: study notes admin delete"
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'study-notes' AND public.is_admin());

DROP POLICY IF EXISTS "Avatar images are publicly accessible." ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload an avatar." ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update an avatar." ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete an avatar." ON storage.objects;
CREATE POLICY "avatars: public read"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'avatars');
CREATE POLICY "avatars: authenticated insert own folder"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND public.is_active_app_user(auth.uid())
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
CREATE POLICY "avatars: authenticated update own folder"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND public.is_active_app_user(auth.uid())
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND public.is_active_app_user(auth.uid())
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
CREATE POLICY "avatars: authenticated delete own folder"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'avatars'
    AND public.is_active_app_user(auth.uid())
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
