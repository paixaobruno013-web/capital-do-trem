-- The profile media limit is enforced by a SECURITY DEFINER trigger.
-- The trigger remains active, but callers must not invoke the trigger function directly.
REVOKE EXECUTE ON FUNCTION public.enforce_profile_media_limit() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.enforce_profile_media_limit() SET search_path = '';