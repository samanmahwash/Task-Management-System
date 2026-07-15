/*
# Task Management System Schema — RLS Policies

Applies row-level security policies to all tables.
- profiles: read all (team collaboration), update/insert own.
- projects: read if creator or member; creator insert/update/delete.
- project_members: read if member or project creator; creator insert/delete.
- tasks: project members read/insert/update; creator or project owner delete.
- comments: project members read; insert own; delete own.
- attachments: project members read; insert own; delete own.
- notifications: own read/update/insert/delete.
*/

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_all" ON profiles;
CREATE POLICY "profiles_select_all" ON profiles FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- PROJECTS
DROP POLICY IF EXISTS "projects_select_members" ON projects;
CREATE POLICY "projects_select_members" ON projects FOR SELECT TO authenticated USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = projects.id AND pm.user_id = auth.uid())
);
DROP POLICY IF EXISTS "projects_insert_own" ON projects;
CREATE POLICY "projects_insert_own" ON projects FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
DROP POLICY IF EXISTS "projects_update_own" ON projects;
CREATE POLICY "projects_update_own" ON projects FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
DROP POLICY IF EXISTS "projects_delete_own" ON projects;
CREATE POLICY "projects_delete_own" ON projects FOR DELETE TO authenticated USING (created_by = auth.uid());

-- PROJECT MEMBERS
DROP POLICY IF EXISTS "pm_select_membership" ON project_members;
CREATE POLICY "pm_select_membership" ON project_members FOR SELECT TO authenticated USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM projects p WHERE p.id = project_members.project_id AND p.created_by = auth.uid())
  OR EXISTS (SELECT 1 FROM project_members pm2 WHERE pm2.project_id = project_members.project_id AND pm2.user_id = auth.uid())
);
DROP POLICY IF EXISTS "pm_insert_creator" ON project_members;
CREATE POLICY "pm_insert_creator" ON project_members FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM projects p WHERE p.id = project_members.project_id AND p.created_by = auth.uid())
);
DROP POLICY IF EXISTS "pm_delete_creator" ON project_members;
CREATE POLICY "pm_delete_creator" ON project_members FOR DELETE TO authenticated USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM projects p WHERE p.id = project_members.project_id AND p.created_by = auth.uid())
);

-- TASKS
DROP POLICY IF EXISTS "tasks_select_members" ON tasks;
CREATE POLICY "tasks_select_members" ON tasks FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM projects p WHERE p.id = tasks.project_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid())))
);
DROP POLICY IF EXISTS "tasks_insert_members" ON tasks;
CREATE POLICY "tasks_insert_members" ON tasks FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM projects p WHERE p.id = tasks.project_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid())))
);
DROP POLICY IF EXISTS "tasks_update_members" ON tasks;
CREATE POLICY "tasks_update_members" ON tasks FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM projects p WHERE p.id = tasks.project_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid())))
) WITH CHECK (
  EXISTS (SELECT 1 FROM projects p WHERE p.id = tasks.project_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid())))
);
DROP POLICY IF EXISTS "tasks_delete_creator" ON tasks;
CREATE POLICY "tasks_delete_creator" ON tasks FOR DELETE TO authenticated USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM projects p WHERE p.id = tasks.project_id AND p.created_by = auth.uid())
);

-- COMMENTS
DROP POLICY IF EXISTS "comments_select_members" ON comments;
CREATE POLICY "comments_select_members" ON comments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.id = comments.task_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid())))
);
DROP POLICY IF EXISTS "comments_insert_own" ON comments;
CREATE POLICY "comments_insert_own" ON comments FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.id = comments.task_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid())))
);
DROP POLICY IF EXISTS "comments_delete_own" ON comments;
CREATE POLICY "comments_delete_own" ON comments FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ATTACHMENTS
DROP POLICY IF EXISTS "attachments_select_members" ON attachments;
CREATE POLICY "attachments_select_members" ON attachments FOR SELECT TO authenticated USING (
  (task_id IS NOT NULL AND EXISTS (SELECT 1 FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.id = attachments.task_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid()))))
  OR (project_id IS NOT NULL AND EXISTS (SELECT 1 FROM projects p WHERE p.id = attachments.project_id AND (p.created_by = auth.uid() OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = auth.uid()))))
);
DROP POLICY IF EXISTS "attachments_insert_own" ON attachments;
CREATE POLICY "attachments_insert_own" ON attachments FOR INSERT TO authenticated WITH CHECK (uploaded_by = auth.uid());
DROP POLICY IF EXISTS "attachments_delete_own" ON attachments;
CREATE POLICY "attachments_delete_own" ON attachments FOR DELETE TO authenticated USING (uploaded_by = auth.uid());

-- NOTIFICATIONS
DROP POLICY IF EXISTS "notifications_select_own" ON notifications;
CREATE POLICY "notifications_select_own" ON notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "notifications_update_own" ON notifications;
CREATE POLICY "notifications_update_own" ON notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "notifications_insert_own" ON notifications;
CREATE POLICY "notifications_insert_own" ON notifications FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "notifications_delete_own" ON notifications;
CREATE POLICY "notifications_delete_own" ON notifications FOR DELETE TO authenticated USING (user_id = auth.uid());
