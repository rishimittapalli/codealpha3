/*
# Add lookup_user_by_email function for project invitations

1. Functions
- `lookup_user_by_email(p_email text)` returns uuid or null. Lets project
  managers invite teammates by email without exposing other users' data.
2. Security
- SECURITY DEFINER with fixed search_path; reads auth.users only to match an
  exact email. EXECUTE restricted to authenticated (revoked from PUBLIC/anon).
*/

CREATE OR REPLACE FUNCTION public.lookup_user_by_email(p_email text)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT id FROM auth.users
  WHERE lower(email) = lower(p_email)
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.lookup_user_by_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_user_by_email(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_user_by_email(text) TO service_role;