import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckSquare, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import type { Task, TaskPriority } from '@/lib/types';
import { TASK_PRIORITIES } from '@/lib/types';
import { EmptyState, PriorityBadge, Spinner } from '@/components/ui/common';

export default function MyTasks() {
  const { user, t } = useApp();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('tasks')
      .select('*, projects(name), profiles(full_name, avatar_url)')
      .eq('assignee_id', user.id)
      .order('due_date', { ascending: true, nullsFirst: false });
    setTasks((data ?? []) as unknown as Task[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const today = new Date().toISOString().slice(0, 10);

  const filtered = tasks.filter((task) => {
    if (filterText && !task.title.toLowerCase().includes(filterText.toLowerCase())) return false;
    if (filterStatus && task.status !== filterStatus) return false;
    if (filterPriority && task.priority !== filterPriority) return false;
    return true;
  });

  const statusLabel = (status: string) => {
    const map: Record<string, string> = { todo: 'todo', in_progress: 'inProgress', review: 'review', completed: 'completedCol' };
    return t(map[status] ?? status);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('myTasks')}</h1>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48 max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder={t('search')} value={filterText} onChange={(e) => setFilterText(e.target.value)} />
        </div>
        <select className="input max-w-44" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label={t('status')}>
          <option value="">{t('status')}: {t('all') || 'All'}</option>
          <option value="todo">{t('todo')}</option>
          <option value="in_progress">{t('inProgress')}</option>
          <option value="review">{t('review')}</option>
          <option value="completed">{t('completedCol')}</option>
        </select>
        <select className="input max-w-40" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} aria-label={t('priority')}>
          <option value="">{t('priority')}: {t('all') || 'All'}</option>
          {TASK_PRIORITIES.map((p: TaskPriority) => <option key={p} value={p}>{t(p)}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<CheckSquare size={44} />} title={t('noTasksYet')} message={t('createFirstProject')} />
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((task) => {
            const overdue = task.status !== 'completed' && task.due_date && task.due_date < today;
            const projectName = (task as unknown as { projects?: { name?: string } }).projects?.name ?? '';
            return (
              <button
                key={task.id}
                onClick={() => navigate(`/projects/${task.project_id}`)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{task.title}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{projectName}</p>
                </div>
                <PriorityBadge priority={task.priority} label={t(task.priority)} />
                <span className="badge hidden bg-slate-100 text-slate-600 sm:inline-flex dark:bg-slate-800 dark:text-slate-300">
                  {statusLabel(task.status)}
                </span>
                {task.due_date && (
                  <span className={`badge ${overdue ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                    {overdue ? t('overdue') : task.due_date}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
