/*
# Add triggers for profile creation, timestamps, and notifications

1. Functions & Triggers
- `handle_new_user` trigger on auth.users: creates profiles row + default
  user_settings row on signup (fixes "Database error saving new user").
- `set_updated_at` triggers on projects/tasks/user_settings.
- `task_audit` trigger on tasks: logs activity, notifies assignee on
  assignment and notifies on task updates.
- `comment_notify` trigger on comments: notifies task assignee + task
  creator on new comments.
- `member_added_notify` trigger on project_members: notifies the added user.

2. Security
- SECURITY DEFINER triggers use safe `search_path = public`.
- Notifications written by definer triggers bypass RLS safely.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)));
  INSERT INTO public.user_settings (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at helpers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS projects_set_updated_at ON projects;
CREATE TRIGGER projects_set_updated_at BEFORE UPDATE ON projects
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS tasks_set_updated_at ON tasks;
CREATE TRIGGER tasks_set_updated_at BEFORE UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS user_settings_set_updated_at ON user_settings;
CREATE TRIGGER user_settings_set_updated_at BEFORE UPDATE ON user_settings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Task audit: activity log + assignment/update notifications
CREATE OR REPLACE FUNCTION public.task_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  old_assignee uuid;
  new_assignee uuid := NEW.assignee_id;
  actor uuid := COALESCE(NEW.created_by, NEW.assignee_id);
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.activity_logs (project_id, user_id, action, entity_type, entity_id, details)
    VALUES (NEW.project_id, COALESCE(NEW.created_by, NEW.assignee_id), 'created task', 'task', NEW.id, NEW.title);
    IF new_assignee IS NOT NULL AND new_assignee <> COALESCE(NEW.created_by, new_assignee) THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (new_assignee, 'task_assigned', 'New task assigned', NEW.title, '/projects/' || NEW.project_id);
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    old_assignee := OLD.assignee_id;
    INSERT INTO public.activity_logs (project_id, user_id, action, entity_type, entity_id, details)
    VALUES (NEW.project_id, COALESCE(NEW.created_by, new_assignee), 'updated task', 'task', NEW.id, NEW.title);
    -- newly assigned
    IF new_assignee IS NOT NULL AND new_assignee <> old_assignee THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (new_assignee, 'task_assigned', 'New task assigned', NEW.title, '/projects/' || NEW.project_id);
    END IF;
    -- meaningful change notification to assignee (not the actor themself)
    IF new_assignee IS NOT NULL AND (OLD.status <> NEW.status OR OLD.due_date IS DISTINCT FROM NEW.due_date OR OLD.priority <> NEW.priority)
       AND actor IS DISTINCT FROM new_assignee THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (new_assignee, 'task_updated', 'Task updated', NEW.title || ' — ' || NEW.status, '/projects/' || NEW.project_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tasks_audit ON tasks;
CREATE TRIGGER tasks_audit AFTER INSERT OR UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION public.task_audit();

-- Comment notifications
CREATE OR REPLACE FUNCTION public.comment_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t_project uuid;
  t_title text;
  t_assignee uuid;
  t_creator uuid;
BEGIN
  SELECT project_id, title, assignee_id, created_by INTO t_project, t_title, t_assignee, t_creator
  FROM tasks WHERE id = NEW.task_id;

  INSERT INTO public.activity_logs (project_id, user_id, action, entity_type, entity_id, details)
  VALUES (t_project, NEW.user_id, 'commented on task', 'task', NEW.task_id, t_title);

  IF t_assignee IS NOT NULL AND t_assignee <> NEW.user_id THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (t_assignee, 'comment', 'New comment on your task', t_title, '/projects/' || t_project);
  END IF;
  IF t_creator IS NOT NULL AND t_creator <> NEW.user_id AND t_creator IS DISTINCT FROM t_assignee THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (t_creator, 'comment', 'New comment on your task', t_title, '/projects/' || t_project);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS comments_notify ON comments;
CREATE TRIGGER comments_notify AFTER INSERT ON comments
FOR EACH ROW EXECUTE FUNCTION public.comment_notify();

-- Project member added notification + activity
CREATE OR REPLACE FUNCTION public.member_added_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (NEW.user_id, 'project_added', 'Added to a project', 'You were added as ' || NEW.role, '/projects/' || NEW.project_id);
  INSERT INTO public.activity_logs (project_id, user_id, action, entity_type, entity_id)
  VALUES (NEW.project_id, NEW.user_id, 'joined project', 'project', NEW.project_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS project_members_notify ON project_members;
CREATE TRIGGER project_members_notify AFTER INSERT ON project_members
FOR EACH ROW EXECUTE FUNCTION public.member_added_notify();