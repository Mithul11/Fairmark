import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ErrorState } from '../components/ErrorState';
import { Field, Loaded, MockTag, RegimeTag } from '../components/ui';
import { api } from '../lib/api';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import type { Domain, IngestStatus } from '../types';

const ACTIVE: IngestStatus[] = ['queued', 'fetching', 'chunking', 'embedding'];

function RetrievalTest() {
  const { t } = usePrefs();
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<Domain | ''>('');
  const [onDate, setOnDate] = useState('');
  const test = useMutation({ mutationFn: api.retrievalTest });
  function submit(e: FormEvent) {
    e.preventDefault();
    test.mutate({ query: query.trim(), domain: domain || null, on_date: onDate || null });
  }
  return (
    <section className="flex flex-col gap-4">
      <h2>{t('kbTest')}</h2>
      <form onSubmit={submit} className="grid items-end gap-4 sm:grid-cols-[1fr_auto_auto_auto]">
        <Field label={t('kbQuery')}><input className="field" required maxLength={500} value={query} onChange={(e) => setQuery(e.target.value)} /></Field>
        <Field label={t('kbDomain')}>
          <select className="field" value={domain} onChange={(e) => setDomain(e.target.value as Domain | '')}>
            <option value="">{t('kbAll')}</option>
            <option value="banking">{t('banking')}</option>
            <option value="tax">{t('tax')}</option>
          </select>
        </Field>
        <Field label={t('kbOnDate')}><input className="field" type="date" value={onDate} onChange={(e) => setOnDate(e.target.value)} /></Field>
        <button className="btn" disabled={!query.trim() || test.isPending}>{t('kbSearch')}</button>
      </form>
      {test.error && <ErrorState error={test.error} />}
      {test.data && (test.data.hits.length === 0 ? <p>{t('kbNoHits')}</p> : (
        <div className="sheet overflow-x-auto">
          {test.data.is_mock && <p className="px-4 pt-3"><MockTag /></p>}
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line align-bottom">
                <th className="p-4 font-semibold">{t('kbPassage')}</th>
                {(['kbVector', 'kbText', 'kbRrf', 'kbRerank'] as const).map((k) => <th key={k} className="p-4 text-right font-semibold">{t(k)}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {test.data.hits.map((h) => (
                <tr key={h.chunk_id} className="align-top">
                  <td className="min-w-64 p-4">
                    <span className="flex flex-wrap items-center gap-2"><strong>{h.locator}</strong><RegimeTag regime={h.regime} /></span>
                    <span className="block text-sm text-soft">{h.source_title}</span>
                    {h.excerpt}
                  </td>
                  <td className="p-4 text-right tabular-nums">{h.vector_rank ?? '–'}</td>
                  <td className="p-4 text-right tabular-nums">{h.text_rank ?? '–'}</td>
                  <td className="p-4 text-right tabular-nums">{h.rrf_score.toFixed(4)}</td>
                  <td className="p-4 text-right tabular-nums">{h.rerank_score?.toFixed(3) ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}

export function Knowledge() {
  const { t } = usePrefs();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['sources'],
    queryFn: api.sources,
    refetchInterval: (q) => (q.state.data?.some((s) => ACTIVE.includes(s.status)) ? 1000 : false),
  });
  const ingest = useMutation({
    mutationFn: api.ingest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sources'] }),
  });
  return (
    <div className="flex flex-col gap-10">
      <h1><RevealText text={t('kbTitle')} /></h1>
      <section>
        <h2 className="mb-3">{t('kbSources')}</h2>
        {ingest.error && <ErrorState error={ingest.error} />}
        <Loaded query={query}>
          {(sources) => (
            <ul className="rise-list sheet divide-y divide-line">
              {sources.map((s) => {
                const active = ACTIVE.includes(s.status);
                return (
                  <li key={s.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{s.title} <RegimeTag regime={s.regime} /></p>
                      <p className={s.status === 'failed' ? 'text-over' : s.status === 'ready' ? 'text-ok' : 'text-soft'}>
                        {t(`ing_${s.status}`)}{s.status === 'ready' && `, ${t('kbChunks', { n: s.chunks })}`}{s.error && `: ${s.error}`}
                      </p>
                      {active && <progress className="mt-1 h-2 w-full max-w-sm accent-stamp" max={100} value={s.progress} aria-label={s.title} />}
                    </div>
                    <button className="btn-quiet" disabled={active || ingest.isPending} onClick={() => ingest.mutate(s.id)}>
                      {t(s.status === 'not_started' ? 'kbIngest' : 'kbReingest')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Loaded>
      </section>
      <RetrievalTest />
    </div>
  );
}
