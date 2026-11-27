import { useEffect, useState, useCallback } from 'react';
import { Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import { Avatar, EmptyState, Spinner } from '@/components/ui/common';

type TeamRow = {
  project_id: string;
  role: string;
  projects: { id: string; name: string } | null;
  profiles: { id: string; full_name: string | null; avatar_url: string | null } | null;
};

export default function Team() {
  const { user, t } = useApp();
  const [rows, setRows] = useState<TeamRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data: myProjects } = await supabase.from('projects').select('id');
    const ids = (myProjects ?? []).map((p) => p.id);
    if (ids.length === 0) {
      setRows([]);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('project_members')
      .select('project_id, role, projects(id, name), profiles(id, full_name, avatar_url)')
      .in('project_id', ids);
    setRows((data ?? []) as unknown as TeamRow[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  // Group by user
  const byUser = new Map<string, { name: string; avatar: string | null; projects: { id: string; name: string; role: string }[] }>();
  for (const row of rows) {
    const id = row.profiles?.id ?? 'unknown';
    const entry = byUser.get(id) ?? { name: row.profiles?.full_name ?? 'Member', avatar: row.profiles?.avatar_url ?? null, projects: [] };
    if (row.projects) {
      entry.projects.push({ id: row.projects.id, name: row.projects.name, role: row.role });
    }
    byUser.set(id, entry);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('teamMembers')}</h1>
      {loading ? (
        <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>
      ) : byUser.size === 0 ? (
        <EmptyState icon={<Users size={44} />} title={t('noMembersYet')} message={t('createFirstProject')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {[...byUser.entries()].map(([id, entry]) => (
            <div key={id} className="card flex items-start gap-3 p-4">
              <Avatar name={entry.name} url={entry.avatar} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{entry.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {entry.projects.length} {entry.projects.length === 1 ? 'project' : 'projects'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {entry.projects.slice(0, 4).map((p) => (
                    <span key={p.id} className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {p.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
