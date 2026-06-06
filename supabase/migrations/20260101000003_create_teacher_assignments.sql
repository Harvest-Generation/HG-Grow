CREATE TABLE public.teacher_assignments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  learner_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_by UUID REFERENCES public.users(id),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (teacher_id, learner_id)
);
