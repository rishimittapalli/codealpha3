import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Trash2, Send, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/context/AppContext';
import { Alert, Avatar, Spinner } from '@/components/ui/common';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const SUGGESTIONS = [
  'Summarize my projects',
  'Which tasks are pending?',
  'Which tasks are overdue?',
  'What should I work on next?',
  'What are the upcoming deadlines?',
  'Which tasks have high priority?',
  'Summarize recent team activity',
];

const HISTORY_KEY = 'teamflow-ai-history';

export default function AiAssistant() {
  const { user, t } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(HISTORY_KEY);
      return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const seed = sessionStorage.getItem('teamflow-ai-seed');
    if (seed) {
      sessionStorage.removeItem('teamflow-ai-seed');
      void send(seed, []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy]);

  useEffect(() => {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-30)));
  }, [messages]);

  const send = async (text: string, history?: ChatMessage[]) => {
    const question = text.trim();
    if (!question || busy) return;
    setError(null);
    const base = history ?? messages;
    const next: ChatMessage[] = [...base, { role: 'user', content: question }];
    setMessages(next);
    setInput('');
    setBusy(true);

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setError('Your session has expired. Please sign in again.');
      setBusy(false);
      return;
    }

    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/teamflow-ai`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({ messages: next.slice(-12) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || typeof data.reply !== 'string') {
        setError(
          data && typeof data.error === 'string'
            ? data.error
            : 'The AI assistant is unavailable right now. Please try again in a moment.',
        );
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.reply as string }]);
      }
    } catch {
      setError('Could not reach the AI assistant. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const clear = () => {
    setMessages([]);
    setError(null);
    sessionStorage.removeItem(HISTORY_KEY);
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-10rem)] max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-violet2-600 text-white">
            <Sparkles size={16} />
          </div>
          <div>
            <h1 className="text-sm font-semibold">TeamFlow AI</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">English · తెలుగు · हिन्दी · தமிழ் · ಕನ್ನಡ · മലയാളം</p>
          </div>
        </div>
        <button onClick={clear} className="btn-secondary !px-3 !py-1.5 text-xs" disabled={messages.length === 0}>
          <Trash2 size={13} /> {t('clearConversation')}
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 && !busy && (
          <div className="flex flex-col items-center gap-1 py-8 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-violet2-600 text-white">
              <Sparkles size={24} />
            </div>
            <p className="max-w-sm text-sm text-slate-600 dark:text-slate-300">{t('aiWelcome')}</p>
            <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">{t('suggestedQuestions')}</p>
            <div className="mt-2 flex max-w-md flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role === 'assistant' && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-violet2-600 text-white">
                <Sparkles size={13} />
              </div>
            )}
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-br-md bg-brand-600 text-white'
                  : 'rounded-bl-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              {m.content}
            </div>
            {m.role === 'user' && <Avatar name={user?.email ?? '?'} size={28} />}
          </div>
        ))}

        {busy && (
          <div className="flex gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-violet2-600 text-white">
              <Sparkles size={13} />
            </div>
            <div className="rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 dark:bg-slate-800">
              <Spinner size={16} className="text-brand-600" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <div className="px-5 pb-2">
          <Alert kind="error" message={error} />
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => { e.preventDefault(); void send(input); }}
        className="flex items-center gap-2 border-t border-slate-100 p-4 dark:border-slate-800"
      >
        <input
          className="input"
          placeholder={t('aiPlaceholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
        />
        <button type="submit" disabled={busy || !input.trim()} className="btn-primary shrink-0" aria-label={t('send')}>
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

// Team members quick-link card reused on the AI page footer
export function TeamLinkCard() {
  return (
    <Link to="/team" className="card flex items-center gap-3 p-4 hover:shadow-pop">
      <Users size={20} className="text-brand-600" />
      <span className="text-sm font-medium">Manage team members</span>
    </Link>
  );
}
