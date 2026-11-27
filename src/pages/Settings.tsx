import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import { LANGUAGES } from '@/lib/i18n';
import Modal from '@/components/ui/Modal';
import { Alert, Avatar, Spinner } from '@/components/ui/common';
import { Monitor, Moon, Sun, Upload, Trash2, LogOut } from 'lucide-react';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-6">
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      {children}
    </div>
  );
}

export default function Settings() {
  const { user, profile, settings, t, theme, setTheme, lang, setLang, refreshProfile, signOut } = useApp();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || profileBusy) return;
    setProfileBusy(true);
    setProfileMsg(null);
    setProfileErr(null);
    const { error: err } = await supabase
      .from('profiles')
      .update({ full_name: fullName, avatar_url: avatarUrl || null })
      .eq('id', user.id);
    setProfileBusy(false);
    if (err) {
      setProfileErr('Could not save your profile. Please try again.');
      return;
    }
    setProfileMsg(t('saved'));
    void refreshProfile();
  };

  const uploadAvatar = async (file: File) => {
    if (!user) return;
    setProfileErr(null);
    const fileExt = file.name.split('.').pop();
    const path = `${user.id}/avatar-${Date.now()}.${fileExt}`;
    const { error: uploadErr } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true });
    if (uploadErr) {
      setProfileErr('Could not upload the image. You can paste an image URL instead.');
      return;
    }
    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
    setAvatarUrl(publicUrl);
    await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', user.id);
    void refreshProfile();
  };

  const updateEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEmail || emailBusy()) return;
    setEmailErr(null);
    setEmailMsg(null);
    const { error: err } = await supabase.auth.updateUser({ email: newEmail });
    if (err) {
      setEmailErr('Could not update the email. Make sure it is a valid, unused address.');
      return;
    }
    setEmailMsg('A confirmation link was sent to your new email address.');
    setNewEmail('');
  };

  const emailBusy = () => false;

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!newPassword || passwordBusy()) return;
    setPasswordErr(null);
    setPasswordMsg(null);
    const { error: err } = await supabase.auth.updateUser({ password: newPassword });
    if (err) {
      setPasswordErr('Could not change the password. It must be at least 6 characters.');
      return;
    }
    setPasswordMsg(t('saved'));
    setNewPassword('');
  };

  const passwordBusy = () => false;

  const toggleNotification = async (key: 'notif_task_assigned' | 'notif_deadline' | 'notif_comments' | 'notif_project_updates', value: boolean) => {
    try {
      await supabase.from('user_settings').update({ [key]: value }).eq('user_id', user!.id);
    } catch {
      // non-fatal
    }
  };

  const deleteAccount = async () => {
    if (!user || deleteBusy) return;
    setDeleteBusy(true);
    // Clean up user data (RLS-scoped), then sign out.
    await Promise.all([
      supabase.from('notifications').delete().eq('user_id', user.id),
      supabase.from('user_settings').delete().eq('user_id', user.id),
      supabase.from('comments').delete().eq('user_id', user.id),
      supabase.from('tasks').update({ assignee_id: null }).eq('assignee_id', user.id),
    ]);
    await supabase.from('project_members').delete().eq('user_id', user.id);
    const owned = await supabase.from('projects').select('id').eq('owner_id', user.id);
    for (const p of owned.data ?? []) {
      await supabase.from('projects').delete().eq('id', p.id);
    }
    await supabase.from('profiles').delete().eq('id', user.id);
    await supabase.auth.signOut();
    navigate('/signup', { replace: true });
  };

  const themeOptions = [
    { id: 'light' as const, icon: Sun, label: t('light') },
    { id: 'dark' as const, icon: Moon, label: t('dark') },
    { id: 'system' as const, icon: Monitor, label: t('system') },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('settings')}</h1>

      <Section title={t('appearance')}>
        <div className="flex flex-wrap gap-3">
          {themeOptions.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => setTheme(id)}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                theme === id
                  ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('language')}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                lang === l.code
                  ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('profileSettings')}>
        <form onSubmit={saveProfile} className="space-y-4">
          {profileMsg && <Alert kind="success" message={profileMsg} />}
          {profileErr && <Alert kind="error" message={profileErr} />}
          <div className="flex items-center gap-4">
            <Avatar name={fullName || user?.email} url={avatarUrl || profile?.avatar_url} size={56} />
            <label className="btn-secondary cursor-pointer">
              <Upload size={15} /> Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadAvatar(file);
                }}
              />
            </label>
          </div>
          <div>
            <label className="label" htmlFor="set-name">{t('fullName')}</label>
            <input id="set-name" className="input max-w-sm" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="set-avatar">Avatar URL</label>
            <input id="set-avatar" className="input max-w-sm" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className="label" htmlFor="set-email">{t('updateEmail')}</label>
            <div className="flex max-w-sm gap-2">
              <input id="set-email" type="email" className="input" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder={user?.email ?? ''} />
            </div>
            {emailMsg && <div className="mt-2"><Alert kind="info" message={emailMsg} /></div>}
            {emailErr && <div className="mt-2"><Alert kind="error" message={emailErr} /></div>}
            <button onClick={updateEmail} type="button" className="btn-secondary mt-2">{t('updateEmail')}</button>
          </div>
          <button type="submit" disabled={profileBusy} className="btn-primary">
            {profileBusy && <Spinner size={16} />} {t('saveChanges')}
          </button>
        </form>
      </Section>

      <Section title={t('changePassword')}>
        <form onSubmit={changePassword} className="space-y-3">
          {passwordMsg && <Alert kind="success" message={passwordMsg} />}
          {passwordErr && <Alert kind="error" message={passwordErr} />}
          <div>
            <label className="label" htmlFor="set-password">{t('newPassword')}</label>
            <input id="set-password" type="password" minLength={6} required className="input max-w-sm" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <button type="submit" className="btn-primary">{t('changePassword')}</button>
        </form>
      </Section>

      <Section title={t('notificationSettings')}>
        <div className="space-y-3">
          {([
            ['notif_task_assigned', t('taskAssignedNotifs')],
            ['notif_deadline', t('deadlineNotifs')],
            ['notif_comments', t('commentNotifs')],
            ['notif_project_updates', t('projectUpdateNotifs')],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 dark:border-slate-700">
              <span className="text-sm">{label}</span>
              <input
                type="checkbox"
                checked={settings ? settings[key] : true}
                onChange={(e) => toggleNotification(key, e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
            </label>
          ))}
        </div>
      </Section>

      <Section title={t('accountSettings')}>
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 px-4 py-3 dark:border-slate-700">
            <p className="text-sm text-slate-500">{t('email')}</p>
            <p className="text-sm font-medium">{user?.email}</p>
          </div>
          <button
            onClick={async () => {
              await signOut();
              navigate('/login', { replace: true });
            }}
            className="btn-secondary"
          >
            <LogOut size={15} /> {t('logout')}
          </button>
          <div>
            <button onClick={() => setDeleteOpen(true)} className="btn-danger">
              <Trash2 size={15} /> {t('deleteAccount')}
            </button>
          </div>
        </div>
      </Section>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title={t('deleteAccount')} maxWidth="max-w-md">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This will permanently delete your account, your projects, and all tasks inside them. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={() => setDeleteOpen(false)} className="btn-secondary">{t('cancel')}</button>
          <button onClick={deleteAccount} disabled={deleteBusy} className="btn-danger">
            {deleteBusy && <Spinner size={16} />} {t('deleteAccount')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
