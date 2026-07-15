export type UserRole = 'admin' | 'manager' | 'member' | 'viewer';

export type TaskStatus =
  | 'backlog'
  | 'todo'
  | 'in_progress'
  | 'review'
  | 'testing'
  | 'completed'
  | 'blocked';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type ProjectStatus = 'active' | 'on_hold' | 'completed' | 'archived';

export interface Profile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  deadline: string | null;
  priority: Priority;
  status: ProjectStatus;
  created_by: string;
  created_at: string;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  created_at: string;
  profiles?: Profile;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  project_id: string;
  assigned_to: string | null;
  priority: Priority;
  status: TaskStatus;
  deadline: string | null;
  labels: string[];
  created_by: string;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  projects?: Project;
}

export interface Comment {
  id: string;
  task_id: string;
  user_id: string;
  text: string;
  created_at: string;
  profiles?: Profile;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  task_id: string | null;
  project_id: string | null;
  created_at: string;
}

export interface Attachment {
  id: string;
  task_id: string | null;
  project_id: string | null;
  file_name: string;
  file_url: string;
  file_type: string;
  uploaded_by: string;
  created_at: string;
}

export const TASK_STATUSES: { value: TaskStatus; label: string; color: string }[] = [
  { value: 'backlog', label: 'Backlog', color: 'slate' },
  { value: 'todo', label: 'To Do', color: 'blue' },
  { value: 'in_progress', label: 'In Progress', color: 'amber' },
  { value: 'review', label: 'Review', color: 'violet' },
  { value: 'testing', label: 'Testing', color: 'cyan' },
  { value: 'completed', label: 'Completed', color: 'emerald' },
  { value: 'blocked', label: 'Blocked', color: 'rose' },
];

export const PRIORITIES: { value: Priority; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'slate' },
  { value: 'medium', label: 'Medium', color: 'blue' },
  { value: 'high', label: 'High', color: 'amber' },
  { value: 'urgent', label: 'Urgent', color: 'rose' },
];

export const PROJECT_STATUSES: { value: ProjectStatus; label: string; color: string }[] = [
  { value: 'active', label: 'Active', color: 'emerald' },
  { value: 'on_hold', label: 'On Hold', color: 'amber' },
  { value: 'completed', label: 'Completed', color: 'blue' },
  { value: 'archived', label: 'Archived', color: 'slate' },
];
