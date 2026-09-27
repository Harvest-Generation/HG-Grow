-- OPERATOR RUN ONLY, AFTER migration, during the maintenance window.
-- psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v grantor_id='<active-super-admin-uuid>' \
--   -f /path/to/phase1_apply_approved_grants.sql
-- Run from a private directory containing reviewed CSVs with headers:
-- approved-admin-permissions.csv: user_id,permission
-- approved-teaching-modules.csv: user_id,module_id
-- This file adds approved grants only; it neither invents scope nor removes grants.
\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE planned_admin_permissions(user_id uuid, permission text) ON COMMIT DROP;
CREATE TEMP TABLE planned_teaching_modules(user_id uuid, module_id uuid) ON COMMIT DROP;
\copy planned_admin_permissions FROM 'approved-admin-permissions.csv' WITH (FORMAT csv, HEADER true)
\copy planned_teaching_modules FROM 'approved-teaching-modules.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.admin_permissions(user_id,permission,granted_by)
SELECT user_id,permission,:'grantor_id'::uuid FROM planned_admin_permissions
ON CONFLICT(user_id,permission) DO UPDATE SET granted_by=EXCLUDED.granted_by;
INSERT INTO public.module_teaching_permissions(user_id,module_id,granted_by)
SELECT user_id,module_id,:'grantor_id'::uuid FROM planned_teaching_modules
ON CONFLICT(user_id,module_id) DO UPDATE SET granted_by=EXCLUDED.granted_by;
-- The recipient/grantor triggers and permission constraint validate every row.
SELECT count(*) AS verified_administrative_grants FROM planned_admin_permissions p
JOIN public.admin_permissions a USING(user_id,permission);
SELECT count(*) AS verified_teaching_grants FROM planned_teaching_modules p
JOIN public.module_teaching_permissions m USING(user_id,module_id);
COMMIT;
