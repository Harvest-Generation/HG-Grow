-- ============================================================
-- Fix RLS Recursion and Ambiguity
-- ============================================================

-- 1. Drop problematic policies on public.users
DROP POLICY IF EXISTS "users: admin read all" ON public.users;
DROP POLICY IF EXISTS "users: admin update" ON public.users;

-- 2. Create a secure function to check admin status without recursion
-- This function uses SECURITY DEFINER to bypass RLS checks on the users table
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Re-create policies using the helper function
CREATE POLICY "users: admin read all" ON public.users
  FOR SELECT USING (public.is_admin());

CREATE POLICY "users: admin update" ON public.users
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Fix other tables that might have similar recursive patterns
DROP POLICY IF EXISTS "modules: admin all" ON public.modules;
CREATE POLICY "modules: admin all" ON public.modules
  USING (public.is_admin());

DROP POLICY IF EXISTS "progress: admin all" ON public.learner_progress;
CREATE POLICY "progress: admin all" ON public.learner_progress
  USING (public.is_admin());

DROP POLICY IF EXISTS "activity_logs: admin all" ON public.activity_logs;
CREATE POLICY "activity_logs: admin all" ON public.activity_logs
  USING (public.is_admin());

DROP POLICY IF EXISTS "storage: admin write" ON storage.objects;
CREATE POLICY "storage: admin write" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'study-notes' AND public.is_admin()
  );
