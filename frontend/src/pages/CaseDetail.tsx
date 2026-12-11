import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Clock, FolderOpen, Landmark } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DayRuler } from '../components/DayRuler';
import { DraftEditor } from '../components/DraftEditor';
import { ErrorState } from '../components/ErrorState';
import { CitationCard, Loaded, MockTag, RegimeTag } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, today } from '../lib/dates';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import type { CaseDetail as Case, CaseStatus } from '../types';

const STATUSES: CaseStatus[] = ['open', 'waiting', 'escalated', 'resolved'];
const STATUS_ICONS = { open: FolderOpen, waiting: Clock, escalated: Landmark, resolved: CircleCheck };

function Body({ c }: { c: Case }) {
  const { t } = usePrefs();
  const queryClient = useQueryClient();
  const onSuccess = (next: Case) => {
    queryClient.setQueryData(['case', c.id], next);
    void queryClient.invalidateQueries({ queryKey: ['cases'] });
  };
  const status = useMutation({ mutationFn: (s: CaseStatus) => api.setCaseStatus(c.id, s), onSuccess });
  const stepDone = useMutation({
    mutationFn: (v: { id: string; done: boolean }) => api.setStepDone(c.id, v.id, v.done), onSuccess,
  });
  const draft = useMutation({
    mutationFn: () => api.createDraft(c.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['case', c.id] }),
  });
  const error = status.error ?? stepDone.error ?? draft.error;

  // While a change is being saved, show it as if it had worked. If it fails, the page goes back.
  const current = status.isPending ? status.variables : c.status;
  const steps = c.steps.map((s) => (stepDone.isPending && stepDone.variables.id === s.id ? { ...s, done: stepDone.variables.done } : s));
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done)?.id;

  return (
    <div className="flex flex-col gap-10">
      <section className="rise rounded-xl border border-stamp/40 bg-stamp-wash p-5 md:p-8">
        <h1><RevealText text={c.title} /></h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-soft">
          {c.institution} <RegimeTag regime={c.regime} /> {c.is_mock && <MockTag />}
        </p>
        {c.summary && <p className="mt-3 text-lg">{c.summary}</p>}
        <div role="group" aria-label={t('status')} className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {STATUSES.map((s) => {
            const Icon = STATUS_ICONS[s];
            const on = s === current;
            return (
              <button key={s} aria-pressed={on} onClick={() => !on && !status.isPending && status.mutate(s)}
                className={`flex items-center gap-2 rounded-md border-2 px-3 py-2.5 text-left font-semibold leading-tight transition ${on ? 'border-stamp bg-stamp text-onfill' : 'border-line bg-paper hover:-translate-y-0.5 hover:border-stamp'}`}>
                <Icon size={20} className="shrink-0" aria-hidden />{t(`st_${s}`)}
              </button>
            );
          })}
        </div>
        {error && <div className="mt-4"><ErrorState error={error} /></div>}
        {c.domain === 'banking' && current !== 'resolved' && (
          <div className="mt-6 border-t border-stamp/40 pt-6"><DayRuler key={c.incident_date} start={c.incident_date} /></div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2>{t('steps')}</h2>
          <p className="font-medium" role="status">{t('stepsDone', { n: done, total: steps.length })}</p>
        </div>
        <div aria-hidden="true" className="mb-4 flex gap-1.5">
          {steps.map((s, i) => (
            <span key={s.id} className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
              <span className="block h-full origin-left rounded-full bg-ok transition-transform duration-500" style={{ transform: `scaleX(${i < done ? 1 : 0})` }} />
            </span>
          ))}
        </div>
        <ol className="rise-list flex flex-col gap-3">
          {steps.map((s) => (
            <li key={s.id}
              className={`relative rounded-lg border-2 p-5 transition-colors ${s.id === next ? 'border-stamp bg-stamp-wash' : 'border-line bg-paper hover:border-stamp/60'}`}>
              <label className="flex cursor-pointer gap-4">
                <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-stamp" checked={s.done}
                  onChange={(e) => !stepDone.isPending && stepDone.mutate({ id: s.id, done: e.target.checked })} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={`text-lg font-semibold ${s.done ? 'text-soft' : ''}`}>{s.title}</span>
                    {s.id === next && <span className="rounded bg-stamp px-2 text-sm font-semibold text-onfill">{t('stepNext')}</span>}
                  </span>
                  <span className={`block ${s.done ? 'text-soft' : ''}`}>{s.detail}</span>
                  {s.due_date && !s.done && (
                    <span className={`mt-1 block font-semibold ${s.due_date < today() ? 'text-over' : 'text-due'}`}>
                      {t('byDate', { date: formatDate(s.due_date) })}
                    </span>
                  )}
                </span>
                {s.done && <span className="stamp self-center border-ok px-3 py-0.5 font-bold text-ok" style={{ boxShadow: 'none' }}>{t('stepDone')}</span>}
              </label>
              {s.citation && (
                <details className="ml-10 mt-2">
                  <summary className="cursor-pointer text-stamp">{t('sources')}</summary>
                  <div className="mt-2"><CitationCard c={s.citation} /></div>
                </details>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>{t('drafts')}</h2>
          <button className="btn-quiet" disabled={draft.isPending} onClick={() => draft.mutate()}>{t('draftNew')}</button>
        </div>
        {c.drafts.map((d) => <DraftEditor key={d.id} draft={d} />)}
      </section>

      <section>
        <h2 className="mb-3">{t('timeline')}</h2>
        <ol className="border-l-2 border-ink pl-5">
          {c.timeline.map((e) => (
            <li key={e.id} className="relative mb-4 before:absolute before:-left-[1.7rem] before:top-1.5 before:h-3 before:w-3 before:rounded-full before:bg-stamp"><span className="block text-sm text-soft">{formatDate(e.at)}</span>{e.text}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function CaseDetail() {
  const { t } = usePrefs();
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['case', id], queryFn: () => api.case(id) });
  return (
    <div className="flex flex-col gap-4">
      <Link to="/cases" className="self-start text-stamp underline">{t('backCases')}</Link>
      <Loaded query={query}>{(c) => <Body key={c.id} c={c} />}</Loaded>
    </div>
  );
}
