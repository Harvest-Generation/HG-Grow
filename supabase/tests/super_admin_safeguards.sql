BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES
 ('93000000-0000-4000-8000-000000000001','guard-last@test.invalid',now()),
 ('93000000-0000-4000-8000-000000000002','guard-backup@test.invalid',now());
UPDATE public.users SET role='super_admin' WHERE id IN ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002');
-- Isolate the last-admin condition without committing changes to existing data.
UPDATE public.users SET is_active=false WHERE role='super_admin' AND id NOT IN ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002');
SELECT lives_ok($$UPDATE public.users SET role='admin' WHERE id='93000000-0000-4000-8000-000000000002'$$,'A Super Admin can be demoted when another remains');
SET LOCAL ROLE service_role;
SELECT throws_ok($$UPDATE public.users SET role='admin' WHERE id='93000000-0000-4000-8000-000000000001'$$,'23514','Cannot remove or deactivate the last active Super Admin','Service role cannot demote last Super Admin');
SELECT throws_ok($$UPDATE public.users SET is_active=false WHERE id='93000000-0000-4000-8000-000000000001'$$,'23514','Cannot remove or deactivate the last active Super Admin','Cannot deactivate last Super Admin');
SELECT throws_ok($$UPDATE public.users SET deleted_at=now() WHERE id='93000000-0000-4000-8000-000000000001'$$,'23514','Cannot remove or deactivate the last active Super Admin','Cannot soft-delete last Super Admin');
SELECT throws_ok($$DELETE FROM public.users WHERE id='93000000-0000-4000-8000-000000000001'$$,'23514','Cannot remove or deactivate the last active Super Admin','Cannot hard-delete last Super Admin');
SELECT throws_ok($$UPDATE app_private.authorization_state SET active_super_admins=99$$,'42501',NULL,'Service role cannot forge the protected counter');
RESET ROLE;
SELECT throws_ok($$DELETE FROM auth.users WHERE id='93000000-0000-4000-8000-000000000001'$$,'23514','Cannot remove or deactivate the last active Super Admin','Auth deletion cascade cannot remove last Super Admin');
SELECT is((SELECT active_super_admins FROM app_private.authorization_state),1::bigint,'Failed removals preserve counter');
SELECT is((SELECT count(*) FROM public.users WHERE role='super_admin' AND is_active AND deleted_at IS NULL),1::bigint,'One active Super Admin remains');
UPDATE public.users SET role='super_admin' WHERE id='93000000-0000-4000-8000-000000000002';
SELECT throws_ok($$UPDATE public.users SET is_active=false WHERE id IN ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002')$$,'23514','Cannot remove or deactivate the last active Super Admin','Bulk deactivation cannot remove all Super Admins');
SELECT is((SELECT active_super_admins FROM app_private.authorization_state),2::bigint,'Failed bulk write rolls back counter');
SELECT ok((SELECT proconfig @> ARRAY['search_path=pg_catalog'] FROM pg_proc WHERE oid='public.rls_auto_enable()'::regprocedure),'Event trigger search path fixed');
SELECT ok((SELECT proconfig @> ARRAY['search_path=pg_catalog'] FROM pg_proc WHERE oid='public.update_updated_at_column()'::regprocedure),'Timestamp trigger search path fixed');
SELECT lives_ok($$UPDATE public.users SET full_name='Updated safely' WHERE id='93000000-0000-4000-8000-000000000002'$$,'Timestamp trigger still works with fixed path');
SELECT * FROM finish();
ROLLBACK;
