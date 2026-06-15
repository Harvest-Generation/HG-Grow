-- Add missing RLS policies for teacher_assignments table

CREATE POLICY "teacher_assignments: admin read all" ON public.teacher_assignments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "teacher_assignments: teacher read own" ON public.teacher_assignments
  FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "teacher_assignments: learner read own" ON public.teacher_assignments
  FOR SELECT USING (learner_id = auth.uid());

-- Allow insertions (autoAssignTeacher uses adminClient which bypasses RLS, but just in case)
-- Actually, we don't strictly need INSERT/UPDATE if we always use adminClient for mutations.
