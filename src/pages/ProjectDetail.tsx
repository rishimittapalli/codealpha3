import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Send, Trash2, MessageSquare, UserPlus, Settings2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import {
  type Project, type Task, type TaskStatus, type TaskPriority,
  type ProjectMember, type Comment, TASK_STATUSES, TASK_PRIORITIES,
} from '@/lib/types';
import Modal from '@/components/ui/Modal';
import { Alert, Avatar, EmptyState, PriorityBadge, Spinner } from '@/components/ui/common';

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, t, lang } = useApp();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'board' | 'members'>('board');
  const [filterText, setFilterText] = useState('');
  const [filterPriority, setFilterPriority] = useState<string>('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>('todo');
  const [commentTaskId, setCommentTaskId] = useState<string | null>(null);

  const [myRole, setMyRole] = useState<string>('member');

  const load = useCallback(async () => {
    if (!user || !id) return;
    setLoading(true);
    const [{ data: p, error: pErr }, { data: tasksData }, { data: membersData }] = await Promise.all([
      supabase.from('projects').select('*').eq('id', id).maybeSingle(),
      supabase.from('tasks').select('*, profiles(full_name, avatar_url)').eq('project_id', id).order('position').order('created_at'),
      supabase.from('project_members').select('*, profiles(full_name, avatar_url)').eq('project_id', id),
    ]);
    if (pErr || !p) {
      setError('This project does not exist or you do not have access to it.');
      setLoading(false);
      return;
    }
    setProject(p);
    setTasks((tasksData ?? []) as Task[]);
    setMembers((membersData ?? []) as ProjectMember[]);
    const mine = (membersData ?? []).find((m) => m.user_id === user.id);
    if (p.owner_id === user.id) setMyRole('owner');
    else if (mine) setMyRole(mine.role);
    setLoading(false);
  }, [user, id]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`project-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `project_id=eq.${id}` }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, load]);

  const memberOptions = members.map((m) => ({
    id: m.user_id,
    name: (typeof m.profiles === 'object' && m.profiles && 'full_name' in m.profiles ? (m.profiles as { full_name: string | null }).full_name : null) ?? 'Member',
  }));

  const canManage = myRole === 'owner' || myRole === 'admin';

  const filteredTasks = tasks.filter((task) => {
    if (filterText && !task.title.toLowerCase().includes(filterText.toLowerCase())) return false;
    if (filterPriority && task.priority !== filterPriority) return false;
    return true;
  });

  if (loading) {
    return <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>;
  }

  if (error || !project) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Alert kind="error" message={error ?? 'Project not found.'} />
        <Link to="/projects" className="btn-secondary"><ArrowLeft size={16} /> {t('projects')}</Link>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div>
        <Link to="/projects" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600 dark:text-slate-400">
          <ArrowLeft size={14} /> {t('projects')}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            {project.description && <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{project.description}</p>}
          </div>
          {canManage && (
            <button
              onClick={() => navigate(`/projects?edit=${project.id}`)}
              className="btn-secondary"
            >
              <Settings2 size={16} /> {t('edit')}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          {(['board', 'members'] as const).map((tabId) => (
            <button
              key={tabId}
              onClick={() => setTab(tabId)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === tabId ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tabId === 'board' ? t('kanban') : t('teamMembers')}
            </button>
          ))}
        </div>
        {tab === 'board' && (
          <>
            <input className="input max-w-56" placeholder={t('search')} value={filterText} onChange={(e) => setFilterText(e.target.value)} />
            <select className="input max-w-40" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} aria-label={t('priority')}>
              <option value="">{t('priority')}: {t('low')}/{t('high')}</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </>
        )}
      </div>

      {tab === 'board' ? (
        <KanbanBoard
          tasks={filteredTasks}
          memberOptions={memberOptions}
          today={today}
          t={t}
          lang={lang}
          onAddTask={(status) => { setEditingTask(null); setDefaultStatus(status); setTaskModalOpen(true); }}
          onEditTask={(task) => { setEditingTask(task); setTaskModalOpen(true); }}
          onStatusChange={async (task, status) => {
            await supabase.from('tasks').update({ status }).eq('id', task.id);
            void load();
          }}
          onOpenComments={(taskId) => setCommentTaskId(taskId)}
        />
      ) : (
        <MembersPanel
          projectId={project.id}
          ownerId={project.owner_id}
          members={members}
          canManage={canManage}
          t={t}
          onChanged={() => void load()}
        />
      )}

      {taskModalOpen && (
        <TaskModal
          key={editingTask?.id ?? defaultStatus}
          projectId={project.id}
          task={editingTask}
          defaultStatus={defaultStatus}
          memberOptions={memberOptions}
          t={t}
          onClose={() => setTaskModalOpen(false)}
          onSaved={() => { setTaskModalOpen(false); void load(); }}
        />
      )}

      {commentTaskId && (
        <CommentsModal
          taskId={commentTaskId}
          t={t}
          onClose={() => setCommentTaskId(null)}
        />
      )}
    </div>
  );
}

/* ============================ Kanban board ============================ */

function KanbanBoard({
  tasks, memberOptions, today, t, onAddTask, onEditTask, onStatusChange, onOpenComments,
}: {
  tasks: Task[];
  memberOptions: { id: string; name: string }[];
  today: string;
  t: (key: string) => string;
  onAddTask: (status: TaskStatus) => void;
  onEditTask: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onOpenComments: (taskId: string) => void;
  lang: string;
}) {
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {TASK_STATUSES.map(({ id: status, labelKey }) => {
        const columnTasks = tasks.filter((task) => task.status === status);
        return (
          <div
            key={status}
            onDragOver={(e) => { e.preventDefault(); setDragOver(status); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const taskId = e.dataTransfer.getData('text/plain');
              const task = tasks.find((task2) => task2.id === taskId);
              if (task && task.status !== status) onStatusChange(task, status);
            }}
            className={`rounded-xl border p-3 transition-colors ${
              dragOver === status
                ? 'border-brand-400 bg-brand-50 dark:bg-brand-950/40'
                : 'border-slate-200 bg-slate-100/60 dark:border-slate-800 dark:bg-slate-900/60'
            }`}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <h3 className="text-sm font-semibold">{t(labelKey)} <span className="ml-1 text-slate-400">{columnTasks.length}</span></h3>
              <button
                onClick={() => onAddTask(status)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-brand-600 dark:hover:bg-slate-800"
                aria-label={t('addTask')}
              >
                <Plus size={16} />
              </button>
            </div>
            <div className="space-y-2 min-h-24">
              {columnTasks.length === 0 && (
                <p className="px-1 py-6 text-center text-xs text-slate-400">{t('noTasksYet')}</p>
              )}
              {columnTasks.map((task) => {
                const overdue = task.status !== 'completed' && task.due_date && task.due_date < today;
                const assigneeName = task.assignee_id
                  ? memberOptions.find((m) => m.id === task.assignee_id)?.name
                  : null;
                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', task.id)}
                    onClick={() => onEditTask(task)}
                    className="cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-card transition-shadow hover:shadow-pop active:cursor-grabbing dark:border-slate-700 dark:bg-slate-900"
                  >
                    <p className="text-sm font-medium">{task.title}</p>
                    {task.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{task.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <PriorityBadge priority={task.priority} label={t(task.priority)} />
                      {task.due_date && (
                        <span className={`badge ${overdue ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                          {overdue ? t('overdue') : t('dueDate')}: {task.due_date}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      {assigneeName ? (
                        <div className="flex items-center gap-1.5">
                          <Avatar name={assigneeName} size={20} />
                          <span className="truncate text-xs text-slate-500">{assigneeName}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{t('unassigned')}</span>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); onOpenComments(task.id); }}
                        className="rounded p-1 text-slate-400 hover:text-brand-600"
                        title={t('comments')}
                      >
                        <MessageSquare size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ============================ Task modal ============================ */

function TaskModal({
  projectId, task, defaultStatus, memberOptions, onClose, onSaved, t,
}: {
  projectId: string;
  task: Task | null;
  defaultStatus: TaskStatus;
  memberOptions: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
  t: (key: string) => string;
}) {
  const { user } = useApp();
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [assigneeId, setAssigneeId] = useState(task?.assignee_id ?? '');
  const [startDate, setStartDate] = useState(task?.start_date ?? '');
  const [dueDate, setDueDate] = useState(task?.due_date ?? '');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    const payload = {
      title,
      description: description || null,
      status,
      priority,
      assignee_id: assigneeId || null,
      start_date: startDate || null,
      due_date: dueDate || null,
    };
    let err = null;
    if (task) {
      ({ error: err } = await supabase.from('tasks').update(payload).eq('id', task.id));
    } else {
      ({ error: err } = await supabase.from('tasks').insert({ ...payload, project_id: projectId, created_by: user?.id }));
    }
    if (err) {
      setFormError('Could not save the task. Please try again.');
      setSaving(false);
      return;
    }
    onSaved();
  };

  const remove = async () => {
    if (!task) return;
    await supabase.from('tasks').delete().eq('id', task.id);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={task ? t('editTask') : t('addTask')}>
      <form onSubmit={submit} className="space-y-4">
        {formError && <Alert kind="error" message={formError} />}
        <div>
          <label className="label" htmlFor="task-title">{t('taskTitle')}</label>
          <input id="task-title" required className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="task-desc">{t('taskDescription')}</label>
          <textarea id="task-desc" rows={3} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="task-status">{t('status')}</label>
            <select id="task-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{t(s.labelKey)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="task-priority">{t('priority')}</label>
            <select id="task-priority" className="input" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{t(p)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="task-assignee">{t('assignee')}</label>
            <select id="task-assignee" className="input" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">{t('unassigned')}</option>
              {memberOptions.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="task-due">{t('dueDate')}</label>
            <input id="task-due" type="date" className="input" value={dueDate ?? ''} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="task-start">{t('startDate')}</label>
            <input id="task-start" type="date" className="input" value={startDate ?? ''} onChange={(e) => setStartDate(e.target.value)} />
          </div>
        </div>
        <div className="flex justify-between">
          {task ? (
            <button type="button" onClick={remove} className="btn-danger"><Trash2 size={15} /> {t('delete')}</button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">{t('cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving && <Spinner size={16} />} {t('save')}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ============================ Comments ============================ */

function CommentsModal({ taskId, onClose, t }: { taskId: string; onClose: () => void; t: (key: string) => string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('comments')
      .select('*, profiles(full_name, avatar_url)')
      .eq('task_id', taskId)
      .order('created_at');
    setComments((data ?? []) as Comment[]);
  }, [taskId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || sending) return;
    setSending(true);
    setError(null);
    const { error: err } = await supabase.from('comments').insert({ task_id: taskId, body: body.trim() });
    setSending(false);
    if (err) {
      setError('Could not post your comment. Please try again.');
      return;
    }
    setBody('');
    void load();
  };

  return (
    <Modal open onClose={onClose} title={t('comments')}>
      <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
        {comments.length === 0 && <p className="py-6 text-center text-sm text-slate-500">—</p>}
        {comments.map((c) => {
          const name = (typeof c.profiles === 'object' && c.profiles && 'full_name' in c.profiles ? (c.profiles as { full_name: string | null }).full_name : null) ?? 'Member';
          return (
            <div key={c.id} className="flex gap-2.5">
              <Avatar name={name} size={30} />
              <div className="min-w-0 flex-1 rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-medium">{name}</p>
                  <p className="shrink-0 text-[11px] text-slate-400">{new Date(c.created_at).toLocaleString()}</p>
                </div>
                <p className="mt-0.5 text-sm whitespace-pre-wrap">{c.body}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={send} className="mt-4 space-y-2">
        {error && <Alert kind="error" message={error} />}
        <div className="flex gap-2">
          <input className="input" placeholder={t('addComment')} value={body} onChange={(e) => setBody(e.target.value)} />
          <button type="submit" disabled={sending || !body.trim()} className="btn-primary shrink-0">
            <Send size={15} />
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ============================ Members ============================ */

function MembersPanel({
  projectId, ownerId, members, canManage, onChanged, t,
}: {
  projectId: string;
  ownerId: string;
  members: ProjectMember[];
  canManage: boolean;
  onChanged: () => void;
  t: (key: string) => string;
}) {
  const { user } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  const [emailOrId, setEmailOrId] = useState('');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const { data: userId, error: lookupErr } = await supabase.rpc('lookup_user_by_email', {
      p_email: emailOrId.trim(),
    });
    if (lookupErr || !userId) {
      setError('No TeamFlow account was found with that email address.');
      setBusy(false);
      return;
    }
    const { error: err } = await supabase
      .from('project_members')
      .insert({ project_id: projectId, user_id: userId as string, role });
    setBusy(false);
    if (err) {
      setError('Could not add this member. They may already be on the project.');
      return;
    }
    setAddOpen(false);
    setEmailOrId('');
    onChanged();
  };

  const changeRole = async (memberId: string, newRole: string) => {
    await supabase.from('project_members').update({ role: newRole }).eq('id', memberId);
    onChanged();
  };

  const removeMember = async (memberId: string) => {
    await supabase.from('project_members').delete().eq('id', memberId);
    onChanged();
  };

  return (
    <div className="max-w-2xl space-y-4">
      {canManage && (
        <button onClick={() => setAddOpen(true)} className="btn-primary"><UserPlus size={16} /> {t('addMember')}</button>
      )}
      {members.length === 0 ? (
        <EmptyState icon={<UserPlus size={36} />} title={t('noMembersYet')} />
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {members.map((m) => {
            const name = (typeof m.profiles === 'object' && m.profiles && 'full_name' in m.profiles ? (m.profiles as { full_name: string | null }).full_name : null) ?? 'Member';
            const effectiveRole = m.user_id === ownerId ? 'owner' : m.role;
            return (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={name} url={(typeof m.profiles === 'object' && m.profiles && 'avatar_url' in m.profiles) ? (m.profiles as { avatar_url: string | null }).avatar_url : null} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{name}</p>
                  <p className="text-xs text-slate-500 capitalize">{t(effectiveRole)}</p>
                </div>
                {canManage && effectiveRole !== 'owner' && (
                  <>
                    <select
                      value={m.role}
                      onChange={(e) => changeRole(m.id, e.target.value)}
                      className="input max-w-32"
                      aria-label={t('role')}
                    >
                      <option value="member">{t('member')}</option>
                      <option value="admin">{t('admin')}</option>
                    </select>
                    <button
                      onClick={() => removeMember(m.id)}
                      className="rounded-lg p-2 text-slate-400 hover:text-rose-600"
                      title={t('removeMember') ?? 'Remove'}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
                {!canManage && m.user_id === user?.id && (
                  <button onClick={() => removeMember(m.id)} className="btn-secondary">{t('leaveProject') || 'Leave'}</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t('addMember')}>
        <form onSubmit={addMember} className="space-y-4">
          {error && <Alert kind="error" message={error} />}
          <div>
            <label className="label" htmlFor="member-id">{t('email')}</label>
            <input id="member-id" type="email" required className="input" value={emailOrId} onChange={(e) => setEmailOrId(e.target.value)} placeholder="teammate@example.com" />
            <p className="mt-1 text-xs text-slate-500">Enter the email your teammate signed up with.</p>
          </div>
          <div>
            <label className="label" htmlFor="member-role">{t('role')}</label>
            <select id="member-role" className="input" value={role} onChange={(e) => setRole(e.target.value as 'admin' | 'member')}>
              <option value="member">{t('member')}</option>
              <option value="admin">{t('admin')}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">{t('cancel')}</button>
            <button type="submit" disabled={busy} className="btn-primary">{busy && <Spinner size={16} />} {t('addMember')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
