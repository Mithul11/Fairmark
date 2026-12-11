import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Bar, BarChart, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { EmptyState, Loaded, MockTag } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/dates';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import type { Run } from '../types';

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function Runs() {
  const { t } = usePrefs();
  const query = useQuery({ queryKey: ['runs'], queryFn: api.runs });
  return (
    <div className="flex flex-col gap-6">
      <h1><RevealText text={t('runsTitle')} /></h1>
      <Loaded query={query}>
        {(runs) => runs.length === 0 ? <EmptyState text={t('runsEmpty')} action={t('askFirst')} to="/" /> : (
          <ul className="rise-list sheet divide-y divide-line">
            {runs.map((r) => (
              <li key={r.id}>
                <Link to={`/runs/${r.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 hover:bg-ledger">
                  <span className="min-w-0 flex-1 basis-64 font-medium">{r.question}</span>
                  <span className="flex items-center gap-3 text-soft">
                    {r.is_mock && <MockTag />}
                    <span className={r.status === 'failed' ? 'text-over' : ''}>{t(`run_${r.status}`)}</span>
                    <span className="tabular-nums">{seconds(r.duration_ms)}</span>
                    <span>{formatDate(r.created_at)}</span>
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

function Detail({ r }: { r: Run }) {
  const { t } = usePrefs();
  const data = r.steps.map((s) => ({ name: s.label, ms: s.duration_ms ?? 0 }));
  const facts: [string, string | number][] = [
    [t('status'), t(`run_${r.status}`)], [t('runDuration'), seconds(r.duration_ms)],
    [t('runCalls'), r.llm_calls], [t('runTokens'), r.tokens],
  ];
  return (
    <div className="flex flex-col gap-6">
      <h1><RevealText text={r.question} /> {r.is_mock && <MockTag />}</h1>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        {facts.map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="text-xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
      <section className="sheet p-5">
        <h2 className="mb-3">{t('runSteps')}</h2>
        <div aria-hidden="true">
          <ResponsiveContainer width="100%" height={data.length * 48 + 16}>
            <BarChart data={data} layout="vertical" margin={{ right: 56 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--ink))', fontSize: 15 }} />
              <Bar dataKey="ms" fill="rgb(var(--stamp))" barSize={22} isAnimationActive={false}>
                <LabelList dataKey="ms" position="right" fill="rgb(var(--ink))" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ul className="sr-only">{data.map((d, i) => <li key={i}>{d.name}: {d.ms}</li>)}</ul>
      </section>
    </div>
  );
}

export function RunDetail() {
  const { t } = usePrefs();
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['runs', id], queryFn: () => api.run(id) });
  return (
    <div className="flex flex-col gap-4">
      <Link to="/runs" className="self-start text-stamp underline">{t('backRuns')}</Link>
      <Loaded query={query}>{(r) => <Detail r={r} />}</Loaded>
    </div>
  );
}
