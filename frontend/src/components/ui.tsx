import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatDate } from '../lib/dates';
import { usePrefs } from '../lib/prefs';
import type { Citation, Regime } from '../types';
import { ErrorState } from './ErrorState';
import { SkeletonRows } from './Skeleton';

interface QueryLike<T> { data: T | undefined; error: unknown; refetch: () => unknown }

export function Loaded<T>({ query, children }: { query: QueryLike<T>; children: (data: T) => ReactNode }) {
  const error = query.error ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : null;
  if (query.data !== undefined) return <>{error}{children(query.data)}</>;
  if (error) return error;
  return <SkeletonRows />;
}

export function MockTag({ answer = false }: { answer?: boolean }) {
  const { t } = usePrefs();
  return <span className="rounded bg-due px-1.5 text-sm font-semibold text-onfill">{t(answer ? 'mockAnswer' : 'mockTag')}</span>;
}

const REGIMES: Record<Regime, string> = {
  'RB-IOS-2026': 'RB-IOS 2026',
  'ITA-2025': 'Income-tax Act 2025',
  'ITA-1961': 'Income-tax Act 1961',
};
export function RegimeTag({ regime }: { regime: Regime }) {
  return <span className="whitespace-nowrap rounded border border-stamp px-1.5 text-sm font-medium text-stamp">{REGIMES[regime]}</span>;
}

export function CitationCard({ c, id }: { c: Citation; id?: string }) {
  const { t } = usePrefs();
  const safeUrl = c.url && /^https:\/\//i.test(c.url) ? c.url : null;
  return (
    <div id={id} tabIndex={-1} className="border-l-4 border-stamp bg-stamp-wash px-4 py-3">
      <p className="break-words">
        <strong>[{c.marker}] {c.source_title}, {c.locator}</strong>
        <span className="text-soft">, {c.effective_from ? t('inForce', { date: formatDate(c.effective_from) }) : t('noEffectiveDate')}</span>
        {' '}<RegimeTag regime={c.regime} />
      </p>
      <p className="mt-1">{c.excerpt}</p>
      {safeUrl && (
        <a className="text-stamp underline" href={safeUrl} target="_blank" rel="noopener noreferrer">{t('openSource')}</a>
      )}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
    </label>
  );
}

export function EmptyState({ text, action, to }: { text: string; action: string; to: string }) {
  return (
    <div className="sheet flex flex-col items-start gap-4 p-5">
      <p>{text}</p>
      <Link className="btn" to={to}>{action}</Link>
    </div>
  );
}
