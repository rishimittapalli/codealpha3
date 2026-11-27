import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, MoreVertical, Pencil, Trash2, FolderKanban, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import type { Project } from '@/lib/types';
import Modal from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner } from '@/components/ui/common';

export default function Projects() {
  const { user, t } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('projects')
      .select('*')
      .order('updated_at', { ascending: false });
    if (err) setError('Could not load your projects. Please refresh the page.');
    else setError(null);
    setProjects(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  // open create modal when navigated with ?new=1
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpenId(null);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(p: Project) {
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? '');
    setFormError(null);
    setModalOpen(true);
    setMenuOpenId(null);
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    setFormError(null);
    if (editing) {
      const { error: err } = await supabase
        .from('projects')
        .update({ name, description: description || null })
        .eq('id', editing.id);
      if (err) {
        setFormError('Could not save the project. Please try again.');
        setSaving(false);
        return;
      }
    } else {
      const { data: created, error: err } = await supabase
        .from('projects')
        .insert({ name, description: description || null })
        .select()
        .maybeSingle();
      if (err || !created) {
        setFormError('Could not create the project. Please try again.');
        setSaving(false);
        return;
      }
      // add creator as owner member
      await supabase.from('project_members').insert({
        project_id: created.id,
        user_id: user.id,
        role: 'owner',
      });
    }
    setSaving(false);
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { error: err } = await supabase.from('projects').delete().eq('id', deleteTarget.id);
    if (err) setError('Could not delete the project. Only project owners can delete projects.');
    setDeleteTarget(null);
    void load();
  };

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(filter.toLowerCase()) ||
      (p.description ?? '').toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{t('projects')}</h1>
        <button onClick={openCreate} className="btn-primary">
          <Plus size={16} /> {t('newProject')}
        </button>
      </div>

      {error && <Alert kind="error" message={error} />}

      <div className="relative max-w-sm">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          className="input pl-9"
          placeholder={t('search')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={44} />}
          title={projects.length === 0 ? t('noProjectsYet') : t('searchResults')}
          message={projects.length === 0 ? t('createFirstProject') : undefined}
          action={
            projects.length === 0 ? (
              <button onClick={openCreate} className="btn-primary"><Plus size={16} /> {t('createProject')}</button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.id} className="card group relative flex flex-col p-5 transition-shadow hover:shadow-pop">
              <button
                onClick={() => navigate(`/projects/${p.id}`)}
                className="flex-1 text-left"
              >
                <h3 className="font-semibold group-hover:text-brand-600 dark:group-hover:text-brand-400">{p.name}</h3>
                {p.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{p.description}</p>
                )}
                <span className={`badge mt-3 ${
                  p.status === 'active'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}>
                  {p.status}
                </span>
              </button>
              <div className="absolute right-3 top-3" ref={menuOpenId === p.id ? menuRef : undefined}>
                <button
                  onClick={() => setMenuOpenId(menuOpenId === p.id ? null : p.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                  aria-label="Project menu"
                >
                  <MoreVertical size={16} />
                </button>
                {menuOpenId === p.id && (
                  <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-slate-200 bg-white py-1 shadow-pop dark:border-slate-700 dark:bg-slate-900">
                    <button onClick={() => openEdit(p)} className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Pencil size={14} /> {t('edit')}
                    </button>
                    <button onClick={() => { setDeleteTarget(p); setMenuOpenId(null); }} className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-rose-600 hover:bg-slate-100 dark:text-rose-400 dark:hover:bg-slate-800">
                      <Trash2 size={14} /> {t('delete')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / edit modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? t('edit') : t('newProject')}>
        <form onSubmit={save} className="space-y-4">
          {formError && <Alert kind="error" message={formError} />}
          <div>
            <label className="label" htmlFor="proj-name">{t('projectName')}</label>
            <input id="proj-name" required className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="proj-desc">{t('projectDescription')}</label>
            <textarea id="proj-desc" rows={3} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">{t('cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Spinner size={16} />} {t('save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={t('delete')} maxWidth="max-w-md">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t('confirmDelete')} &quot;{deleteTarget?.name}&quot;? All tasks and members will be removed.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={() => setDeleteTarget(null)} className="btn-secondary">{t('cancel')}</button>
          <button onClick={confirmDelete} className="btn-danger">{t('delete')}</button>
        </div>
      </Modal>
    </div>
  );
}
