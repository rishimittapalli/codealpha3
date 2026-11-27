export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type ProjectStatus = 'active' | 'completed' | 'archived';

export type Project = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
};

export type ProjectMember = {
  id: string;
  project_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  created_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
};

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type Task = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  start_date: string | null;
  due_date: string | null;
  position: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
};

export type Comment = {
  id: string;
  task_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
};

export type Notification = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
};

export type ActivityLog = {
  id: string;
  project_id: string | null;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
};

export type UserSettings = {
  user_id: string;
  theme: 'light' | 'dark' | 'system';
  language: string;
  notif_task_assigned: boolean;
  notif_deadline: boolean;
  notif_comments: boolean;
  notif_project_updates: boolean;
};

export const TASK_STATUSES: { id: TaskStatus; labelKey: string }[] = [
  { id: 'todo', labelKey: 'todo' },
  { id: 'in_progress', labelKey: 'inProgress' },
  { id: 'review', labelKey: 'review' },
  { id: 'completed', labelKey: 'completedCol' },
];

export const TASK_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
