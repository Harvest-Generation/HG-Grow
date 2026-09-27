-- Forward migration to ensure learner_progress contains teacher_id and cohort_label
-- introduced alongside event cohort tracking and per-module teacher assignments.

ALTER TABLE public.learner_progress
  ADD COLUMN IF NOT EXISTS teacher_id UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS cohort_label TEXT;

-- Stub rls_auto_enable for local environments if not provided by the cloud template
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
RETURNS event_trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN;
END;
$$;
