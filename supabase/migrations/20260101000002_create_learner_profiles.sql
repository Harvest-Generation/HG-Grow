CREATE TABLE public.learner_profiles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  baptism_date    DATE,
  cohort_label    TEXT,                    -- e.g. "2025 Class A"
  notes           TEXT,                    -- private teacher/admin notes
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
