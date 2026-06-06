CREATE TYPE activity_event AS ENUM (
  'module_opened',
  'pdf_downloaded',
  'module_completed',
  'module_started',
  'user_login',
  'teacher_assigned',
  'teacher_unassigned',
  'module_created',
  'module_updated',
  'pdf_uploaded'
);

CREATE TABLE public.activity_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event       activity_event NOT NULL,
  entity_type TEXT,                        -- 'module', 'user', etc.
  entity_id   UUID,
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
