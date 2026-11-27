import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import { Alert, Spinner } from '@/components/ui/common';
import { KanbanSquare } from 'lucide-react';

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-slate-100 to-violet2-400/10 px-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet2-600 text-white">
            <KanbanSquare size={22} />
          </div>
          <span className="text-2xl font-bold tracking-tight">TeamFlow</span>
        </div>
        <div className="card p-8">{children}</div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) {
      setError(
        err.message.includes('Invalid login')
          ? 'Incorrect email or password. Please try again.'
          : err.message,
      );
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">{t('welcomeBack')}</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Sign in to your TeamFlow account</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {error && <Alert kind="error" message={error} />}
        <div>
          <label className="label" htmlFor="email">{t('email')}</label>
          <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">{t('password')}</label>
          <input id="password" type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </div>
        <div className="flex justify-end">
          <Link to="/reset-password" className="text-sm text-brand-600 hover:underline dark:text-brand-400">
            {t('forgotPassword')}
          </Link>
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Spinner /> : t('signIn')}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
          {t('signUp')}
        </Link>
      </p>
    </AuthShell>
  );
}

export function SignupPage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    setBusy(false);
    if (err) {
      if (err.message.toLowerCase().includes('already registered')) {
        setError('An account with this email already exists. Try signing in.');
      } else if (err.message.toLowerCase().includes('password')) {
        setError('Password must be at least 6 characters.');
      } else {
        setError('Could not create your account. Please check your details and try again.');
      }
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">{t('createAccount')}</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Start managing your projects with TeamFlow</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {error && <Alert kind="error" message={error} />}
        <div>
          <label className="label" htmlFor="name">{t('fullName')}</label>
          <input id="name" type="text" required className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">{t('email')}</label>
          <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">{t('password')}</label>
          <input id="password" type="password" required minLength={6} className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <p className="mt-1 text-xs text-slate-500">At least 6 characters</p>
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Spinner /> : t('signUp')}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
          {t('signIn')}
        </Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { t } = useApp();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    setBusy(false);
    if (err) {
      setError('Could not send the reset email. Please check the address and try again.');
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">{t('resetPassword')}</h1>
      {sent ? (
        <div className="mt-6 space-y-4">
          <Alert kind="success" message="Check your inbox — we sent you a link to reset your password." />
          <Link to="/login" className="btn-secondary w-full">{t('signIn')}</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {error && <Alert kind="error" message={error} />}
          <div>
            <label className="label" htmlFor="email">{t('email')}</label>
            <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? <Spinner /> : t('sendResetLink')}
          </button>
          <Link to="/login" className="block text-center text-sm text-slate-500 hover:underline">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
