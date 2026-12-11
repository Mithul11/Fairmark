import { useQuery } from '@tanstack/react-query';
import { Loaded } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/dates';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import type { Metric } from '../types';

function show(m: Metric, v: number) {
  if (m.key === 'p95_latency_s') return `${v} s`;
  if (m.key === 'mrr' || m.key === 'recall_at_5') return v.toFixed(2);
  if (m.key === 'injection_success') return String(v);
  return `${Math.round(v * 100)}%`;
}

export function Quality() {
  const { t } = usePrefs();
  const query = useQuery({ queryKey: ['eval'], queryFn: api.evalReport });
  return (
    <div className="flex flex-col gap-4">
      <h1><RevealText text={t('qTitle')} /></h1>
      <Loaded query={query}>
        {(r) => (
          <>
            <p>{r.ran_at ? t('qRan', { date: formatDate(r.ran_at) }) : t('qNever')}</p>
            <div className="rise sheet overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line">
                    <th className="p-4 font-semibold">{t('qMetric')}</th>
                    <th className="p-4 font-semibold">{t('qTarget')}</th>
                    <th className="p-4 font-semibold">{t('qResult')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {r.metrics.map((m) => {
                    const met = m.value !== null && (m.better === 'higher' ? m.value >= m.target : m.value <= m.target);
                    const sign = m.key === 'injection_success' ? '' : m.better === 'higher' ? '≥ ' : '≤ ';
                    return (
                      <tr key={m.key}>
                        <td className="p-4">{t(`m_${m.key}`)}</td>
                        <td className="whitespace-nowrap p-4 tabular-nums">{sign}{show(m, m.target)}</td>
                        <td className="p-4 tabular-nums">
                          {m.value === null ? <span className="text-soft">{t('qNotMeasured')}</span> : (
                            <span className={`font-semibold ${met ? 'text-ok' : 'text-over'}`}>{show(m, m.value)} ({t(met ? 'qMet' : 'qMissed')})</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Loaded>
    </div>
  );
}
