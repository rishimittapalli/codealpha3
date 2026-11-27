import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import type { Notification } from '@/lib/types';
import { Spinner } from '@/components/ui/common';

export default function NotificationsPopover() {
  const { user } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    setItems(data ?? []);
    setUnread((data ?? []).filter((n: Notification) => !n.read).length);
  }, [user]);

  useEffect(() => {
    void load();
    const channel = supabase
      .channel('notifications-popover')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user?.id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load, user?.id]);

  const markRead = async (n: Notification) => {
    if (n.read) return;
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
    <div className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) {
            setLoading(true);
            void load().finally(() => setLoading(false));
          }
        }}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label={useApp().t('notifications')}
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-pop dark:border-slate-700 dark:bg-slate-900 sm:w-96">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <h3 className="text-sm font-semibold">{useApp().t('notifications')}</h3>
              {unread > 0 && (
                <button onClick={markAllRead} className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
                  <Check size={13} /> {useApp().t('markAllRead')}
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {loading && items.length === 0 ? (
                <div className="flex justify-center py-8"><Spinner /></div>
              ) : items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">{useApp().t('noNotifications')}</p>
              ) : (
                items.map((n) => (
                  <div
                    key={n.id}
                    className={`group flex gap-3 border-b border-slate-100 px-4 py-3 last:border-0 dark:border-slate-800 ${!n.read ? 'bg-brand-50/60 dark:bg-brand-950/30' : ''}`}
                  >
                    <button
                      className="flex-1 text-left"
                      onClick={() => {
                        void markRead(n);
                        setOpen(false);
                        if (n.link) navigate(n.link);
                      }}
                    >
                      <p className="text-sm font-medium">{n.title}</p>
                      {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{n.body}</p>}
                      <p className="mt-1 text-[11px] text-slate-400">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </button>
                    <div className="flex flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {!n.read && (
                        <button onClick={() => markRead(n)} className="rounded p-1 text-slate-400 hover:text-brand-600" title={useApp().t('markRead')}>
                          <Check size={14} />
                        </button>
                      )}
                      <button onClick={() => remove(n.id)} className="rounded p-1 text-slate-400 hover:text-rose-600" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
