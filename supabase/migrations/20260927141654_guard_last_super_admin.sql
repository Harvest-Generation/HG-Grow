-- Preserve at least one active Super Admin, including privileged/service writes.
BEGIN;
LOCK TABLE public.users IN ACCESS EXCLUSIVE MODE;
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE app_private.authorization_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  active_super_admins bigint NOT NULL CHECK (active_super_admins >= 0)
);
ALTER TABLE app_private.authorization_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.authorization_state FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO app_private.authorization_state(singleton, active_super_admins)
SELECT true, count(*) FROM public.users
WHERE role = 'super_admin' AND is_active AND deleted_at IS NULL;

CREATE FUNCTION public.protect_last_super_admin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  was_active boolean := false;
  remains_active boolean := false;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Cannot truncate application accounts';
  END IF;
  IF TG_OP <> 'INSERT' THEN
    was_active := OLD.role = 'super_admin' AND OLD.is_active AND OLD.deleted_at IS NULL;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    remains_active := NEW.role = 'super_admin' AND NEW.is_active AND NEW.deleted_at IS NULL;
  END IF;
  IF was_active AND NOT remains_active THEN
    -- Atomic counter updates serialize concurrent removals. At repeatable read,
    -- competing updates fail serialization instead of using a stale count.
    UPDATE app_private.authorization_state SET active_super_admins = active_super_admins - 1
    WHERE singleton AND active_super_admins > 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = 'Cannot remove or deactivate the last active Super Admin';
    END IF;
  ELSIF remains_active AND NOT was_active THEN
    UPDATE app_private.authorization_state SET active_super_admins = active_super_admins + 1
    WHERE singleton;
    IF NOT FOUND THEN RAISE EXCEPTION 'Authorization state is missing'; END IF;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_last_super_admin() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER protect_last_super_admin AFTER INSERT OR UPDATE OR DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_super_admin();
CREATE TRIGGER protect_super_admin_truncate BEFORE TRUNCATE ON public.users
  FOR EACH STATEMENT EXECUTE FUNCTION public.protect_last_super_admin();

-- Both functions previously inherited the caller's search_path. Preserve their
-- bodies (including the cloud event-trigger implementation), pin resolution only.
ALTER FUNCTION public.rls_auto_enable() SET search_path = pg_catalog;
ALTER FUNCTION public.update_updated_at_column() SET search_path = pg_catalog;
COMMIT;
