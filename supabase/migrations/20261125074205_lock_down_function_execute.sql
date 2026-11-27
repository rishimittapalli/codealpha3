/*
# Lock down EXECUTE on trigger and helper functions

1. Security changes
- Revoke EXECUTE from PUBLIC, anon, and authenticated on all trigger
  functions (handle_new_user, task_audit, comment_notify,
  member_added_notify) — these are only invoked internally by triggers,
  never through the API.
- Revoke EXECUTE from anon and authenticated on is_project_member and
  has_project_role — they run inside RLS policies only. Keep grants to
  service_role.
- lookup_user_by_email stays executable by authenticated (invite flow).
- Also revoke EXECUTE on set_updated_at for completeness.
*/

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.task_audit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.comment_notify() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.member_added_notify() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, text[]) TO service_role;