import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { t as translate } from '@/lib/i18n';
import type { Profile, UserSettings } from '@/lib/types';

type Theme = 'light' | 'dark' | 'system';

type AppContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  settings: UserSettings | null;
  loading: boolean;
  theme: Theme;
  setTheme: (t: Theme) => void;
  lang: string;
  setLang: (l: string) => void;
  t: (key: string) => string;
  refreshProfile: () => Promise<void>;
  saveSettings: (patch: Partial<UserSettings>) => Promise<void>;
  signOut: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<Theme>('system');
  const [lang, setLangState] = useState('en');

  const loadUserData = useCallback(async (userId: string) => {
    const [{ data: profileData }, { data: settingsData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    ]);
    setProfile(profileData ?? null);
    if (settingsData) {
      setSettings(settingsData);
      setThemeState((settingsData.theme as Theme) ?? 'system');
      setLangState(settingsData.language ?? 'en');
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data: { session: s } }) => {
        if (!mounted) return;
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) {
          await loadUserData(s.user.id);
        }
        if (mounted) setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      (async () => {
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) {
          await loadUserData(s.user.id);
        } else {
          setProfile(null);
          setSettings(null);
          setThemeState('system');
          setLangState('en');
        }
        setLoading(false);
      })();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserData]);

  const applyTheme = (next: Theme) => {
    setThemeState(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  };

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void supabase
          .from('user_settings')
          .update({ theme: next })
          .eq('user_id', data.user.id);
      }
    });
  }, []);

  const setLang = useCallback((next: string) => {
    setLangState(next);
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void supabase
          .from('user_settings')
          .update({ language: next })
          .eq('user_id', data.user.id);
      }
    });
  }, []);

  const saveSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      if (!user) return;
      const next = { ...settings, ...patch, user_id: user.id };
      setSettings(next as UserSettings);
      const { error } = await supabase
        .from('user_settings')
        .upsert(next, { onConflict: 'user_id' });
      if (error) throw error;
    },
    [settings, user],
  );

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    setProfile(data ?? null);
  }, [user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      session,
      user,
      profile,
      settings,
      loading,
      theme,
      setTheme,
      lang,
      setLang,
      t: (key: string) => translate(lang, key),
      refreshProfile,
      saveSettings,
      signOut,
    }),
    [session, user, profile, settings, loading, theme, setTheme, lang, setLang, refreshProfile, saveSettings, signOut],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
