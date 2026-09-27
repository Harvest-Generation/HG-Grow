-- Phase 2 activity vocabulary. Kept separate from the schema migration because
-- new enum values cannot be used in the transaction that adds them.
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_created';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_updated';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_cancelled';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_completed';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_qr_generated';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_qr_revoked';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'session_attendance_recorded';
