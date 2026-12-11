import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Answer } from '../components/Answer';
import { DayRuler } from '../components/DayRuler';
import { ErrorState } from '../components/ErrorState';
import { Field } from '../components/ui';
import { api, ApiError, USE_MOCKS } from '../lib/api';
import { addDays, today } from '../lib/dates';
import { maskNumbers } from '../lib/mask';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import type { AgentStep, Message } from '../types';

type ChatItem = Message & { unfinished?: boolean };

const blank = (role: Message['role'], content: string): ChatItem => ({
  id: `local-${role}-${Date.now()}`, role, content, citations: [], run_id: null, is_mock: false, refused: false,
  created_at: new Date().toISOString(),
});

function Steps({ steps }: { steps: AgentStep[] }) {
  return (
    <ol className="flex flex-col gap-1" aria-live="polite">
      {steps.map((s) => (
        <li key={s.agent} className={`flex items-center gap-2 ${s.status === 'running' ? 'font-medium' : 'text-soft'}`}>
          {s.status === 'running' ? <LoaderCircle size={18} className="animate-spin" aria-hidden />
            : s.status === 'done' ? <Check size={18} className="text-ok" aria-hidden />
            : <X size={18} className="text-over" aria-hidden />}
          {s.label}
        </li>
      ))}
    </ol>
  );
}

export function Ask() {
  const { t } = usePrefs();
  const queryClient = useQueryClient();
  const [complained, setComplained] = useState(() => (USE_MOCKS ? addDays(today(), -42) : today()));
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown; retry: () => void } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const earlier = useQuery({ queryKey: ['conversations'], queryFn: api.conversations });

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  async function ask(raw: string, retrying = false) {
    const text = maskNumbers(raw.trim());
    if (!text || busy) return;
    const controller = new AbortController();
    abort.current = controller;
    const answer = blank('assistant', '');
    const patch = (fn: (m: Message) => Partial<Message>) => {
      if (!controller.signal.aborted) setMessages((all) => all.map((m) => (m.id === answer.id ? { ...m, ...fn(m) } : m)));
    };
    setMessages((all) => [...(retrying ? all.slice(0, -2) : all), blank('user', text), answer]);
    setQuestion('');
    setSteps([]);
    setFailure(null);
    setBusy(true);
    let completed = false;
    let received = false;
    let error: unknown = null;
    try {
      await api.chat({ conversation_id: conversationId, question: text, lang: 'en' }, (e) => {
        if (controller.signal.aborted) return;
        switch (e.type) {
          case 'step':
            setSteps((all) => (all.some((s) => s.agent === e.data.agent)
              ? all.map((s) => (s.agent === e.data.agent ? e.data : s)) : [...all, e.data]));
            break;
          case 'token': received = true; patch((m) => ({ content: m.content + e.data.text })); break;
          case 'citation': patch((m) => ({ citations: [...m.citations, e.data] })); break;
          case 'done':
            completed = true;
            patch(() => ({ is_mock: e.data.is_mock, refused: e.data.refused, run_id: e.data.run_id }));
            setConversationId(e.data.conversation_id);
            break;
          case 'error': error = new ApiError(0, e.data.code, e.data.message, e.data.request_id); break;
        }
      }, controller.signal);
    } catch (err) {
      error = err;
    }
    if (abort.current !== controller) return; // a newer question or conversation took over
    if (!completed) {
      const stopped = controller.signal.aborted;
      if (stopped) setQuestion(text);
      if (stopped && !received) setMessages((all) => all.slice(0, -2));
      else setMessages((all) => all.map((m) => (m.id === answer.id ? { ...m, unfinished: true } : m)));
      if (!stopped) setFailure({ error, retry: () => void ask(text, true) });
    }
    setSteps([]);
    setBusy(false);
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    void queryClient.invalidateQueries({ queryKey: ['runs'] });
  }

  async function open(id: string | null) {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setSteps([]);
    setFailure(null);
    if (!id) {
      setConversationId(null);
      setMessages([]);
      return;
    }
    try {
      const c = await api.conversation(id);
      if (abort.current) return; // a question was asked while this was loading
      setConversationId(id);
      setMessages(c.messages);
    } catch (err) {
      setFailure({ error: err, retry: () => void open(id) });
    }
  }

  const submit = (e: FormEvent) => { e.preventDefault(); void ask(question); };
  const empty = messages.length === 0;
  const last = messages[messages.length - 1];

  return (
    <div className="flex flex-col gap-8">
      {empty ? (
        <section className="flex flex-col gap-5">
          <h1 className="max-w-xl md:text-4xl"><RevealText text={t('rulerTitle')} /></h1>
          <div className="max-w-xs">
            <Field label={t('rulerDate')}>
              <input className="field" type="date" value={complained} max={today()}
                onChange={(e) => e.target.value && setComplained(e.target.value)} />
            </Field>
          </div>
          <DayRuler key={complained} start={complained} />
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          <button className="btn-quiet self-start" onClick={() => void open(null)}>{t('askNew')}</button>
          {messages.map((m, i) => m.role === 'user' ? (
            <h2 key={m.id} className="mt-2"><span className="sr-only">{t('youAsked')}: </span>{m.content}</h2>
          ) : m.content ? (
            <Answer key={m.id} m={m} question={messages[i - 1]?.content ?? ''} state={m.unfinished ? 'unfinished' : busy && m === last ? 'streaming' : 'done'} />
          ) : null)}
          {busy && <Steps steps={steps} />}
          <div ref={end} />
        </section>
      )}

      {failure && <ErrorState error={failure.error} onRetry={failure.retry} />}

      <form onSubmit={submit} className="flex flex-col gap-2">
        <Field label={t('askLabel')} hint={t('askHint')}>
          <textarea className="field" rows={2} maxLength={2000} value={question} placeholder={t('askPlaceholder')}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(question); }
            }} />
        </Field>
        {busy ? (
          <button type="button" className="btn-quiet self-start" onClick={() => abort.current?.abort()}>{t('askStop')}</button>
        ) : (
          <button className="btn self-start" disabled={!question.trim()}>{t('askSend')}</button>
        )}
      </form>

      {empty && (
        <section>
          <h2 className="mb-2">{t('askTry')}</h2>
          <ul className="flex flex-col items-start gap-2">
            {(['eg1', 'eg2', 'eg3'] as const).map((k) => (
              <li key={k}><button className="text-left text-stamp underline" onClick={() => void ask(t(k))}>{t(k)}</button></li>
            ))}
          </ul>
        </section>
      )}
      {empty && earlier.error && <ErrorState error={earlier.error} onRetry={() => void earlier.refetch()} />}
      {empty && !!earlier.data?.length && (
        <section>
          <h2 className="mb-2">{t('askEarlier')}</h2>
          <ul className="rise-list sheet divide-y divide-line">
            {earlier.data.map((c) => (
              <li key={c.id}><button className="w-full px-4 py-3 text-left hover:bg-ledger" onClick={() => void open(c.id)}>{c.title}</button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
