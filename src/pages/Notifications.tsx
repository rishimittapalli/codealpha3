import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import type { Notification } from '@/lib/types';
import { EmptyState, Spinner } from '@/components/ui/common';

export default function Notifications() {
  const { user, t } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    setItems(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const markRead = async (n: Notification) => {
    await supabase.from('notifications').update({ read: true }).eq('id', n.id);
    void load();
  };

  const markAllRead = async () => {
    await supabase.from('notifications').update({ read: true }).eq('user_id', user!.id).eq('read', false);
    void load();
  };

  const remove = async (id: string) => {
    await supabase.from('notifications').delete().eq('id', id);
    void load();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{t('notifications')}</h1>
        {items.some((n) => !n.read) && (
          <button onClick={markAllRead} className="btn-secondary">
            <Check size={15} /> {t('markAllRead')}
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-24"><Spinner size={28} className="text-brand-600" /></div>
      ) : items.length === 0 ? (
        <EmptyState icon={<Bell size={44} />} title={t('noNotifications')} />
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((n) => (
            <div key={n.id} className={`group flex gap-3 px-4 py-3 ${!n.read ? 'bg-brand-50/60 dark:bg-brand-950/30' : ''}`}>
              <div className="mt-0.5">
                {!n.read ? (
                  <span className="block h-2 w-2 rounded-full bg-brand-600" />
                ) : (
                  <Bell size={14} className="text-slate-300 dark:text-slate-600" />
                )}
              </div>
              <button
                className="min-w-0 flex-1 text-left"
                onClick={() => {
                  if (!n.read) void markRead(n);
                  if (n.link) navigate(n.link);
                }}
              >
                <p className="text-sm font-medium">{n.title}</p>
                {n.body && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{n.body}</p>}
                <p className="mt-1 text-[11px] text-slate-400">{new Date(n.created_at).toLocaleString()}</p>
              </button>
              <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                {!n.read && (
                  <button onClick={() => markRead(n)} className="rounded p-1.5 text-slate-400 hover:text-brand-600" title={t('markRead')}>
                    <Check size={15} />
                  </button>
                )}
                <button onClick={() => remove(n.id)} className="rounded p-1.5 text-slate-400 hover:text-rose-600" title={t('delete')}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
