-- P0 authorization hardening.
-- Forward migration: do not edit historical migrations that may already be deployed.

CREATE OR REPLACE FUNCTION public.is_active_app_user(user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = user_id
      AND is_active = TRUE
      AND deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
      AND deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'teacher'
      AND is_active = TRUE
      AND deleted_at IS NULL
  );
$$;

-- User-controlled auth metadata must not grant application roles.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.users (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    NULLIF(BTRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    'learner'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(public.users.full_name, EXCLUDED.full_name);

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'handle_new_user failed for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "users: read own" ON public.users;
CREATE POLICY "users: read own" ON public.users
  FOR SELECT
  USING (auth.uid() = id AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "users: admin read all" ON public.users;
CREATE POLICY "users: admin read all" ON public.users
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "users: admin update" ON public.users;
CREATE POLICY "users: admin update" ON public.users
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "users: self update non-sensitive" ON public.users;
CREATE POLICY "users: self update safe profile fields" ON public.users
  FOR UPDATE
  USING (auth.uid() = id AND public.is_active_app_user(auth.uid()))
  WITH CHECK (auth.uid() = id AND public.is_active_app_user(auth.uid()));

-- RLS decides which rows can be updated; column grants decide which fields.
REVOKE UPDATE ON public.users FROM anon;
REVOKE UPDATE ON public.users FROM authenticated;
GRANT UPDATE (full_name, phone, avatar_url) ON public.users TO authenticated;

-- Keep inactive/deleted actors out of core policies.
DROP POLICY IF EXISTS "users: teacher read assigned" ON public.users;
CREATE POLICY "users: teacher read assigned" ON public.users
  FOR SELECT
  USING (
    public.is_teacher()
    AND is_active = TRUE
    AND deleted_at IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.teacher_assignments
      WHERE teacher_id = auth.uid()
        AND learner_id = users.id
        AND is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "modules: read published" ON public.modules;
CREATE POLICY "modules: read published" ON public.modules
  FOR SELECT
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_app_user(auth.uid())
    AND is_published = TRUE
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "progress: learner own" ON public.learner_progress;
CREATE POLICY "progress: learner own" ON public.learner_progress
  FOR SELECT
  USING (learner_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "progress: teacher assigned" ON public.learner_progress;
CREATE POLICY "progress: teacher assigned" ON public.learner_progress
  FOR SELECT
  USING (
    public.is_teacher()
    AND EXISTS (
      SELECT 1
      FROM public.teacher_assignments
      WHERE teacher_id = auth.uid()
        AND learner_id = learner_progress.learner_id
        AND is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "progress: admin all" ON public.learner_progress;
CREATE POLICY "progress: admin all" ON public.learner_progress
  USING (public.is_admin());

DROP POLICY IF EXISTS "activity_logs: user read own" ON public.activity_logs;
CREATE POLICY "activity_logs: user read own" ON public.activity_logs
  FOR SELECT
  USING (user_id = auth.uid() AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "activity_logs: admin all" ON public.activity_logs;
CREATE POLICY "activity_logs: admin all" ON public.activity_logs
  USING (public.is_admin());

DROP POLICY IF EXISTS "storage: authenticated read" ON storage.objects;
CREATE POLICY "storage: authenticated read"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'study-notes' AND public.is_active_app_user(auth.uid()));

DROP POLICY IF EXISTS "storage: admin write" ON storage.objects;
CREATE POLICY "storage: admin write"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'study-notes' AND public.is_admin());

CREATE OR REPLACE FUNCTION public.validate_teacher_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'teacher_assignments' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.users
      WHERE id = NEW.teacher_id
        AND role = 'teacher'
        AND is_active = TRUE
        AND deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'teacher_assignments.teacher_id must reference an active teacher';
    END IF;
  ELSIF TG_TABLE_NAME = 'learner_progress' AND NEW.teacher_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.users
      WHERE id = NEW.teacher_id
        AND role IN ('teacher', 'admin')
        AND is_active = TRUE
        AND deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'learner_progress.teacher_id must reference an active teacher/admin';
    END IF;
  ELSIF TG_TABLE_NAME = 'events' AND NEW.teacher_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.users
      WHERE id = NEW.teacher_id
        AND role IN ('teacher', 'admin')
        AND is_active = TRUE
        AND deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'events.teacher_id must reference an active teacher/admin';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_teacher_assignment_teacher ON public.teacher_assignments;
CREATE TRIGGER validate_teacher_assignment_teacher
  BEFORE INSERT OR UPDATE OF teacher_id ON public.teacher_assignments
  FOR EACH ROW EXECUTE PROCEDURE public.validate_teacher_reference();

DROP TRIGGER IF EXISTS validate_learner_progress_teacher ON public.learner_progress;
CREATE TRIGGER validate_learner_progress_teacher
  BEFORE INSERT OR UPDATE OF teacher_id ON public.learner_progress
  FOR EACH ROW EXECUTE PROCEDURE public.validate_teacher_reference();

DROP TRIGGER IF EXISTS validate_event_teacher ON public.events;
CREATE TRIGGER validate_event_teacher
  BEFORE INSERT OR UPDATE OF teacher_id ON public.events
  FOR EACH ROW EXECUTE PROCEDURE public.validate_teacher_reference();
