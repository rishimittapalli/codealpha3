import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Search as SearchIcon, FolderKanban, CheckSquare } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import type { Project, Task } from '@/lib/types';
import { EmptyState, PriorityBadge, Spinner } from '@/components/ui/common';

export default function SearchPage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(q);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(q);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      if (!q.trim()) {
        setProjects([]);
        setTasks([]);
        setLoading(false);
        return;
      }
      const [projectsRes, tasksRes] = await Promise.all([
        supabase.from('projects').select('*').ilike('name', `%${q}%`).limit(20),
        supabase.from('tasks').select('*, projects(name)').ilike('title', `%${q}%`).limit(20),
      ]);
      if (!cancelled) {
        setProjects(projectsRes.data ?? []);
        setTasks((tasksRes.data ?? []) as unknown as Task[]);
        setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [q]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('searchResults')}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(`/search?q=${encodeURIComponent(query.trim())}`);
        }}
        className="relative max-w-md"
      >
        <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search')} />
      </form>

      {loading ? (
        <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>
      ) : !q.trim() ? (
        <EmptyState icon={<SearchIcon size={40} />} title={t('search')} />
      ) : (
        <div className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{t('projects')}</h2>
            {projects.length === 0 ? (
              <p className="text-sm text-slate-500">—</p>
            ) : (
              <div className="card divide-y divide-slate-100 dark:divide-slate-800">
                {projects.map((p) => (
                  <Link key={p.id} to={`/projects/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <FolderKanban size={18} className="text-brand-600" />
                    <div>
                      <p className="text-sm font-medium">{p.name}</p>
                      {p.description && <p className="truncate text-xs text-slate-500">{p.description}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{t('myTasks')}</h2>
            {tasks.length === 0 ? (
              <p className="text-sm text-slate-500">—</p>
            ) : (
              <div className="card divide-y divide-slate-100 dark:divide-slate-800">
                {tasks.map((task) => {
                  const projectName = (task as unknown as { projects?: { name?: string } }).projects?.name ?? '';
                  return (
                    <button key={task.id} onClick={() => navigate(`/projects/${task.project_id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <CheckSquare size={18} className="text-violet2-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{task.title}</p>
                        <p className="truncate text-xs text-slate-500">{projectName}</p>
                      </div>
                      <PriorityBadge priority={task.priority} label={t(task.priority)} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
