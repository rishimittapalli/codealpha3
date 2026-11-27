/*
# Create TeamFlow schema

1. New Tables
- `profiles` (id uuid PK = auth.users id, full_name, avatar_url, created_at)
- `projects` (id, owner_id -> profiles, name, description, status, created_at, updated_at)
- `project_members` (id, project_id, user_id, role: owner|admin|member, created_at)
- `tasks` (id, project_id, title, description, status: todo|in_progress|review|completed, priority, assignee_id, start_date, due_date, position, created_by, created_at, updated_at)
- `comments` (id, task_id, user_id, body, created_at)
- `notifications` (id, user_id, type, title, body, link, read, created_at)
- `activity_logs` (id, project_id, user_id, action, entity_type, entity_id, details, created_at)
- `user_settings` (user_id PK, theme, language, notif_task_assigned, notif_deadline, notif_comments, notif_project_updates)

2. Security
- RLS enabled on every table.
- Membership checks use SECURITY DEFINER helper functions with safe search_path
  to avoid infinite recursion in project_members policies.
- Owner columns default to auth.uid() so client inserts omit them safely.
- Grants limited to authenticated (app requires sign-in).

3. Notes
- Functions is_project_member / has_project_role are SECURITY DEFINER with
  `set search_path = public` and EXECUTE revoked from PUBLIC/anon.
*/

-- ============================================================
-- Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','admin','member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','review','completed')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  assignee_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  start_date date,
  due_date date,
  position integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system')),
  language text NOT NULL DEFAULT 'en',
  notif_task_assigned boolean NOT NULL DEFAULT true,
  notif_deadline boolean NOT NULL DEFAULT true,
  notif_comments boolean NOT NULL DEFAULT true,
  notif_project_updates boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_project_members_project ON project_members (project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user ON project_members (user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks (project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks (assignee_id);
CREATE INDEX IF NOT EXISTS idx_comments_task ON comments (task_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, read);
CREATE INDEX IF NOT EXISTS idx_activity_project ON activity_logs (project_id);

-- ============================================================
-- SECURITY DEFINER helpers (avoid RLS recursion)
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = p_project_id AND user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.has_project_role(p_project_id uuid, p_user_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = p_project_id
      AND user_id = p_user_id
      AND role = ANY (p_roles)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, text[]) TO authenticated;

-- ============================================================
-- Enable RLS
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Grants
-- ============================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON project_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON comments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON activity_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_settings TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_project_role(uuid, uuid, text[]) TO service_role;

-- ============================================================
-- Policies: profiles
-- ============================================================

DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON profiles;
CREATE POLICY "Profiles are viewable by authenticated users"
ON profiles FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ============================================================
-- Policies: projects (owner + members)
-- ============================================================

DROP POLICY IF EXISTS "Members can view projects" ON projects;
CREATE POLICY "Members can view projects"
ON projects FOR SELECT
TO authenticated
USING (
  owner_id = auth.uid()
  OR public.is_project_member(id, auth.uid())
);

DROP POLICY IF EXISTS "Users can create projects" ON projects;
CREATE POLICY "Users can create projects"
ON projects FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Project owners can update projects" ON projects;
CREATE POLICY "Project owners can update projects"
ON projects FOR UPDATE
TO authenticated
USING (owner_id = auth.uid() OR public.has_project_role(id, auth.uid(), ARRAY['owner','admin']))
WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Project owners can delete projects" ON projects;
CREATE POLICY "Project owners can delete projects"
ON projects FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- ============================================================
-- Policies: project_members
-- ============================================================

DROP POLICY IF EXISTS "Members can view project members" ON project_members;
CREATE POLICY "Members can view project members"
ON project_members FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_project_member(project_id, auth.uid())
);

DROP POLICY IF EXISTS "Project owners can add members" ON project_members;
CREATE POLICY "Project owners can add members"
ON project_members FOR INSERT
TO authenticated
WITH CHECK (
  public.has_project_role(project_id, auth.uid(), ARRAY['owner','admin'])
  OR EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND projects.owner_id = auth.uid())
);

DROP POLICY IF EXISTS "Project managers can update members" ON project_members;
CREATE POLICY "Project managers can update members"
ON project_members FOR UPDATE
TO authenticated
USING (public.has_project_role(project_id, auth.uid(), ARRAY['owner','admin']))
WITH CHECK (public.has_project_role(project_id, auth.uid(), ARRAY['owner','admin']));

DROP POLICY IF EXISTS "Project managers can remove members" ON project_members;
CREATE POLICY "Project managers can remove members"
ON project_members FOR DELETE
TO authenticated
USING (
  public.has_project_role(project_id, auth.uid(), ARRAY['owner','admin'])
  OR user_id = auth.uid()
);

-- ============================================================
-- Policies: tasks
-- ============================================================

DROP POLICY IF EXISTS "Members can view tasks" ON tasks;
CREATE POLICY "Members can view tasks"
ON tasks FOR SELECT
TO authenticated
USING (public.is_project_member(project_id, auth.uid()));

DROP POLICY IF EXISTS "Members can create tasks" ON tasks;
CREATE POLICY "Members can create tasks"
ON tasks FOR INSERT
TO authenticated
WITH CHECK (public.is_project_member(project_id, auth.uid()));

DROP POLICY IF EXISTS "Members can update tasks" ON tasks;
CREATE POLICY "Members can update tasks"
ON tasks FOR UPDATE
TO authenticated
USING (public.is_project_member(project_id, auth.uid()))
WITH CHECK (public.is_project_member(project_id, auth.uid()));

DROP POLICY IF EXISTS "Managers can delete tasks" ON tasks;
CREATE POLICY "Managers can delete tasks"
ON tasks FOR DELETE
TO authenticated
USING (public.is_project_member(project_id, auth.uid()));

-- ============================================================
-- Policies: comments
-- ============================================================

DROP POLICY IF EXISTS "Members can view comments" ON comments;
CREATE POLICY "Members can view comments"
ON comments FOR SELECT
TO authenticated
USING (public.is_project_member((SELECT project_id FROM tasks WHERE tasks.id = task_id), auth.uid()));

DROP POLICY IF EXISTS "Members can create comments" ON comments;
CREATE POLICY "Members can create comments"
ON comments FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND public.is_project_member((SELECT project_id FROM tasks WHERE tasks.id = task_id), auth.uid())
);

DROP POLICY IF EXISTS "Users can edit own comments" ON comments;
CREATE POLICY "Users can edit own comments"
ON comments FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own comments" ON comments;
CREATE POLICY "Users can delete own comments"
ON comments FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- ============================================================
-- Policies: notifications (strictly own rows)
-- ============================================================

DROP POLICY IF EXISTS "Users can view own notifications" ON notifications;
CREATE POLICY "Users can view own notifications"
ON notifications FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own notifications" ON notifications;
CREATE POLICY "Users can create own notifications"
ON notifications FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
CREATE POLICY "Users can update own notifications"
ON notifications FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own notifications" ON notifications;
CREATE POLICY "Users can delete own notifications"
ON notifications FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- ============================================================
-- Policies: activity_logs
-- ============================================================

DROP POLICY IF EXISTS "Members can view activity" ON activity_logs;
CREATE POLICY "Members can view activity"
ON activity_logs FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR (project_id IS NOT NULL AND public.is_project_member(project_id, auth.uid()))
);

DROP POLICY IF EXISTS "Users can log activity" ON activity_logs;
CREATE POLICY "Users can log activity"
ON activity_logs FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own activity" ON activity_logs;
CREATE POLICY "Users can delete own activity"
ON activity_logs FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- ============================================================
-- Policies: user_settings
-- ============================================================

DROP POLICY IF EXISTS "Users can view own settings" ON user_settings;
CREATE POLICY "Users can view own settings"
ON user_settings FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own settings" ON user_settings;
CREATE POLICY "Users can insert own settings"
ON user_settings FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own settings" ON user_settings;
CREATE POLICY "Users can update own settings"
ON user_settings FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());