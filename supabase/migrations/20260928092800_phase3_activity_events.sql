-- Phase 3 audit vocabulary (separate file: new enum values cannot be used in
-- the transaction that adds them).
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'report_exported';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'account_provisioned';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'permission_changed';
ALTER TYPE public.activity_event ADD VALUE IF NOT EXISTS 'account_updated';
