CREATE TABLE public.module_versions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id     UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  version       INTEGER NOT NULL DEFAULT 1,
  storage_path  TEXT NOT NULL,             -- Supabase Storage path
  file_name     TEXT NOT NULL,
  file_size     BIGINT,
  uploaded_by   UUID REFERENCES public.users(id),
  is_current    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
