import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderKanban, CheckSquare, Clock, AlertTriangle, Plus, Sparkles, ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import type { Project, Task, ActivityLog, Profile } from '@/lib/types';
import { EmptyState, Spinner, Avatar } from '@/components/ui/common';

type Stats = {
  totalProjects: number;
  totalTasks: number;
  pending: number;
  completed: number;
  overdue: number;
};

export default function Dashboard() {
  const { user, profile, t, loading: authLoading } = useApp();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentProjects, setRecentProjects] = useState<Project[]>([]);
  const [activity, setActivity] = useState<(ActivityLog & { profiles?: Pick<Profile, 'full_name'> | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [tasksByProject, setTasksByProject] = useState<Map<string, { completed: number; total: number }>>(new Map());

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);

    const [{ data: projects }, { data: tasks }, { data: logs }] = await Promise.all([
      supabase.from('projects').select('*').order('updated_at', { ascending: false }).limit(6),
      supabase.from('tasks').select('id, status, due_date, project_id, title, action').order('created_at', { ascending: false }).limit(1000),
      supabase
        .from('activity_logs')
        .select('*, profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    const allTasks = tasks ?? [];
    setStats({
      totalProjects: (projects ?? []).length,
      totalTasks: allTasks.length,
      pending: allTasks.filter((task) => task.status !== 'completed').length,
      completed: allTasks.filter((task) => task.status === 'completed').length,
      overdue: allTasks.filter((task) => task.status !== 'completed' && task.due_date && task.due_date < today).length,
    });
    setRecentProjects(projects ?? []);
    setTasksByProject(groupTasksByProject(allTasks));
    setActivity(logs ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void loadDashboard();
  }, [user, loadDashboard]);

  const displayName = profile?.full_name ?? user?.email?.split('@')[0] ?? '';

  const cards = [
    { label: t('totalProjects'), value: stats?.totalProjects ?? 0, icon: FolderKanban, color: 'bg-brand-500' },
    { label: t('totalTasks'), value: stats?.totalTasks ?? 0, icon: CheckSquare, color: 'bg-violet2-500' },
    { label: t('pendingTasks'), value: stats?.pending ?? 0, icon: Clock, color: 'bg-amber-500' },
    { label: t('completedTasks'), value: stats?.completed ?? 0, icon: CheckSquare, color: 'bg-emerald-500' },
    { label: t('overdueTasks'), value: stats?.overdue ?? 0, icon: AlertTriangle, color: 'bg-rose-500' },
  ];

  const openAi = () => {
    setQuestion('');
    setAiOpen(true);
  };

  if (authLoading || (loading && user)) {
    return (
      <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t('welcomeBack')}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={openAi} className="btn-secondary">
            <Sparkles size={16} className="text-violet2-500" /> {t('askAI')}
          </button>
          <button onClick={() => navigate('/projects?new=1')} className="btn-primary">
            <Plus size={16} /> {t('createProject')}
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center gap-3 p-4">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color} text-white`}>
              <Icon size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-2xl font-bold leading-tight">{value}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {stats && stats.totalProjects === 0 ? (
        <EmptyState
          icon={<FolderKanban size={44} />}
          title={t('noProjectsYet')}
          message={t('createFirstProject')}
          action={
            <button onClick={() => navigate('/projects?new=1')} className="btn-primary">
              <Plus size={16} /> {t('createProject')}
            </button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Recent projects */}
          <div className="lg:col-span-2">
            <h2 className="mb-3 text-base font-semibold">{t('recentProjects')}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {recentProjects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => navigate(`/projects/${project.id}`)}
                    className="card group p-4 text-left transition-shadow hover:shadow-pop"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold group-hover:text-brand-600 dark:group-hover:text-brand-400">{project.name}</h3>
                      <ArrowRight size={16} className="mt-1 shrink-0 text-slate-400 group-hover:text-brand-600" />
                    </div>
                    {project.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{project.description}</p>
                    )}
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet2-500 transition-all" style={{ width: `${progressFor(project.id, tasksByProject)}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{t('progress')}: {progressFor(project.id, tasksByProject)}%</p>
                  </button>
              ))}
            </div>
          </div>

          {/* Recent activity */}
          <div>
            <h2 className="mb-3 text-base font-semibold">{t('recentActivity')}</h2>
            <div className="card divide-y divide-slate-100 dark:divide-slate-800">
              {activity.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">—</p>
              ) : (
                activity.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 px-4 py-3">
                    <Avatar name={log.profiles?.full_name ?? '?'} size={28} />
                    <div className="min-w-0 text-sm">
                      <p className="truncate">
                        <span className="font-medium">{log.profiles?.full_name ?? 'Someone'}</span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">{log.action}</span>
                      </p>
                      {log.details && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{log.details}</p>}
                      <p className="text-[11px] text-slate-400">{timeAgo(log.created_at)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {aiOpen && <AiQuickChat onClose={() => setAiOpen(false)} question={question} setQuestion={setQuestion} t={t} />}
    </div>
  );

}

function progressFor(projectId: string, map: Map<string, { completed: number; total: number }>): number {
  const entry = map.get(projectId);
  if (!entry || entry.total === 0) return 0;
  return Math.round((entry.completed / entry.total) * 100);
}

function groupTasksByProject(tasks: { project_id: string; status: string }[]): Map<string, { completed: number; total: number }> {
  const map = new Map<string, { completed: number; total: number }>();
  for (const task of tasks) {
    const entry = map.get(task.project_id) ?? { completed: 0, total: 0 };
    entry.total += 1;
    if (task.status === 'completed') entry.completed += 1;
    map.set(task.project_id, entry);
  }
  return map;
}

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// Lightweight AI chat launcher on the dashboard; full chat lives at /ai
function AiQuickChat({
  onClose,
  question,
  setQuestion,
  t,
}: {
  onClose: () => void;
  question: string;
  setQuestion: (q: string) => void;
  t: (key: string) => string;
}) {
  const navigate = useNavigate();
  const suggestions = ['Summarize my projects', 'Which tasks are pending?', 'Which tasks are overdue?', 'What should I work on next?'];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-pop dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles size={18} className="text-violet2-500" />
          <h2 className="text-lg font-semibold">TeamFlow AI</h2>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('aiWelcome')}</p>
        <div className="mt-4 space-y-2">
          {suggestions.map((s) => (
            <button
              key={s}
              onClick={() => setQuestion(s)}
              className="block w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-brand-400 hover:bg-brand-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {s}
            </button>
          ))}
        </div>
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t('aiPlaceholder')}
          rows={3}
          className="input mt-4"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="btn-secondary">{t('cancel')}</button>
          <button
            onClick={() => {
              sessionStorage.setItem('teamflow-ai-seed', question);
              onClose();
              navigate('/ai');
            }}
            disabled={!question.trim()}
            className="btn-primary"
          >
            {t('send')}
          </button>
        </div>
      </div>
    </div>
  );
}
