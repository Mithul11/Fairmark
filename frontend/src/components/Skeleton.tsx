import { usePrefs } from '../lib/prefs';

/** Placeholder rows shown while a list or table loads. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const { t } = usePrefs();
  return (
    <div role="status" className="sheet divide-y divide-line">
      <span className="sr-only">{t('loading')}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex animate-pulse items-center justify-between gap-6 p-5">
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 rounded bg-line" />
            <div className="h-3 w-1/3 rounded bg-line" />
          </div>
          <div className="h-8 w-20 rounded bg-line" />
        </div>
      ))}
    </div>
  );
}
