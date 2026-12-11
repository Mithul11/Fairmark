import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorState } from '../components/ErrorState';
import { EmptyState, Field, Loaded, MockTag, RegimeTag } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, today } from '../lib/dates';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import type { Domain } from '../types';

function NewCase({ onClose }: { onClose: () => void }) {
  const { t } = usePrefs();
  const navigate = useNavigate();
  // Set by the Save as a case link on an answer.
  const question = (useLocation().state as { question?: string } | null)?.question?.slice(0, 120);
  const queryClient = useQueryClient();
  const [domain, setDomain] = useState<Domain>('banking');
  const create = useMutation({
    mutationFn: api.createCase,
    onSuccess(c) {
      queryClient.setQueryData(['case', c.id], c);
      void queryClient.invalidateQueries({ queryKey: ['cases'] });
      navigate(`/cases/${c.id}`);
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k)).trim();
    create.mutate({ domain, title: s('title'), institution: s('institution'), incident_date: s('date'), summary: s('summary') });
  }
  return (
    <form onSubmit={submit} className="sheet flex flex-col gap-4 p-5">
      <fieldset>
        <legend className="mb-1 font-medium">{t('caseAbout')}</legend>
        <div className="flex gap-5">
          {(['banking', 'tax'] as const).map((d) => (
            <label key={d} className="flex items-center gap-2">
              <input type="radio" name="domain" className="h-4 w-4 accent-stamp" checked={domain === d} onChange={() => setDomain(d)} />{t(d)}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t('caseTitle')}><input className="field" name="title" required maxLength={120} defaultValue={question} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('institution')}><input className="field" name="institution" required maxLength={120} /></Field>
        <Field label={t(domain === 'banking' ? 'dateBanking' : 'dateTax')}>
          <input className="field" name="date" type="date" required max={today()} />
        </Field>
      </div>
      <Field label={t('caseSummary')} hint={t('askHint')}><textarea className="field" name="summary" rows={3} maxLength={2000} /></Field>
      {create.error && <ErrorState error={create.error} />}
      <div className="flex gap-3">
        <button className="btn" disabled={create.isPending}>{t('startCase')}</button>
        <button type="button" className="btn-quiet" onClick={onClose}>{t('cancel')}</button>
      </div>
    </form>
  );
}

export function Cases() {
  const { t } = usePrefs();
  const [params, setParams] = useSearchParams();
  const creating = params.has('new');
  const query = useQuery({ queryKey: ['cases'], queryFn: api.cases });
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1><RevealText text={t('casesTitle')} /></h1>
        {!creating && <button className="btn" onClick={() => setParams({ new: '1' })}>{t('startCase')}</button>}
      </div>
      {creating && <NewCase onClose={() => setParams({})} />}
      <Loaded query={query}>
        {(cases) => cases.length === 0 ? <EmptyState text={t('casesEmpty')} action={t('askFirst')} to="/" /> : (
          <ul className="rise-list sheet divide-y divide-line">
            {cases.map((c) => (
              <li key={c.id}>
                <Link to={`/cases/${c.id}`} className="flex flex-col gap-1 px-5 py-4 hover:bg-ledger sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <span>
                    <span className="block text-lg font-semibold">{c.title}</span>
                    <span className="flex flex-wrap items-center gap-2 text-soft">
                      {c.institution} <RegimeTag regime={c.regime} /> {c.is_mock && <MockTag />}
                    </span>
                  </span>
                  <span className="sm:text-right">
                    <span className="block font-medium">{t(`st_${c.status}`)}</span>
                    <span className={`block ${c.next_deadline && c.next_deadline < today() ? 'text-over' : 'text-due'}`}>
                      {c.next_deadline ? t('nextDeadline', { date: formatDate(c.next_deadline) }) : t('noDeadline')}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}
