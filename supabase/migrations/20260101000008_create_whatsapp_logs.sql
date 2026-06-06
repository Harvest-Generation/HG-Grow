CREATE TYPE whatsapp_status AS ENUM ('pending', 'sent', 'failed', 'delivered');

CREATE TABLE public.whatsapp_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id  UUID NOT NULL REFERENCES public.users(id),
  phone_number  TEXT NOT NULL,
  template_name TEXT NOT NULL,
  payload       JSONB NOT NULL DEFAULT '{}',
  status        whatsapp_status NOT NULL DEFAULT 'pending',
  wa_message_id TEXT,                      -- returned by Meta API
  error_message TEXT,
  sent_at       TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
