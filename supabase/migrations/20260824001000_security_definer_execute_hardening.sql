-- Restrict SECURITY DEFINER functions from unauthenticated API callers.
-- RLS helper functions remain executable by authenticated users because the
-- active policies invoke them. Trigger-only functions are not directly callable.

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_teacher_reference() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.is_active_app_user(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_teacher() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_assigned_teacher(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_event_manager(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_activity_for_user(UUID, activity_event, TEXT, UUID, JSONB) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_active_app_user(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_teacher() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_assigned_teacher(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_event_manager(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_activity_for_user(UUID, activity_event, TEXT, UUID, JSONB) TO authenticated;
