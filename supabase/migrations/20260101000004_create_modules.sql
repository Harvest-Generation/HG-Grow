CREATE TABLE public.modules (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title               TEXT NOT NULL,
  description         TEXT,
  category            TEXT,
  tags                TEXT[] DEFAULT '{}',
  module_order        INTEGER NOT NULL DEFAULT 0,
  estimated_minutes   INTEGER,             -- estimated completion time
  is_published        BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at          TIMESTAMPTZ,
  created_by          UUID REFERENCES public.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
