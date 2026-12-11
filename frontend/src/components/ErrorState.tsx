import { ApiError } from '../lib/api';
import { usePrefs, type T } from '../lib/prefs';
import { StreamError } from '../lib/sse';

function describe(error: unknown, t: T): string {
  if (error instanceof StreamError) return t(error.code === 'stream_timeout' ? 'errTimeout' : 'errInterrupted');
  if (error instanceof ApiError) return error.status >= 500 ? t('errServer') : error.message;
  if (error instanceof TypeError) return t('errNetwork'); // how browsers report a failed fetch
  return error instanceof Error && error.message ? error.message : t('errServer');
}

type Props = { onRetry?: () => void } & ({ error: unknown; message?: never } | { message: string; error?: never });

export function ErrorState({ error, message, onRetry }: Props) {
  const { t } = usePrefs();
  return (
    <div role="alert" className="border-l-4 border-over bg-paper p-4">
      <p className="font-medium text-over">{message ?? describe(error, t)}</p>
      {error instanceof ApiError && error.requestId && (
        <p className="text-sm text-soft">{t('errRequestId', { id: error.requestId })}</p>
      )}
      {onRetry && <button className="btn-quiet mt-2" onClick={onRetry}>{t('retry')}</button>}
    </div>
  );
}
