import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorState } from '../components/ErrorState';
import { Loaded, MockTag } from '../components/ui';
import { api, MAX_UPLOAD_BYTES } from '../lib/api';
import { formatDate } from '../lib/dates';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';

const TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

export function Letters() {
  const { t } = usePrefs();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<'docsTooBig' | 'docsType' | null>(null);
  const query = useQuery({
    queryKey: ['documents'],
    queryFn: api.documents,
    refetchInterval: (q) => (q.state.data?.some((d) => d.status === 'processing') ? 2000 : false),
  });
  const upload = useMutation({
    mutationFn: api.uploadDocument,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
  });

  function take(file: File | undefined) {
    if (!file || upload.isPending) return;
    const bad = !TYPES.includes(file.type) ? 'docsType' : file.size > MAX_UPLOAD_BYTES ? 'docsTooBig' : null;
    setProblem(bad);
    if (!bad) upload.mutate(file);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1><RevealText text={t('docsTitle')} /></h1>
        <p className="mt-2 max-w-prose">{t('docsIntro')}</p>
      </div>
      <div
        className={`border-2 border-dashed p-8 text-center ${dragging ? 'border-stamp bg-stamp-wash' : 'border-soft bg-paper'}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); take(e.dataTransfer.files[0]); }}
      >
        <input ref={input} type="file" hidden accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
        <button className="btn" disabled={upload.isPending} onClick={() => input.current?.click()}>
          {upload.isPending ? t('docsReading') : t('docsChoose')}
        </button>
        <span className="ml-3">{t('docsDrop')}</span>
        <p className="mt-3 text-sm text-soft">{t('docsLimit')}</p>
      </div>
      {problem && <p role="alert" className="font-medium text-over">{t(problem)}</p>}
      {upload.error && <ErrorState error={upload.error} />}
      <Loaded query={query}>
        {(docs) => (
          <ul className="rise-list flex flex-col gap-4">
            {docs.map((d) => (
              <li key={d.id} className="sheet p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="break-all">{d.filename}</h2>
                  {d.is_mock && <MockTag />}
                  <span className="ml-auto text-sm text-soft">{formatDate(d.created_at)}</span>
                </div>
                {d.status === 'processing' && <p className="mt-2 text-soft">{t('docsReading')}</p>}
                {d.status === 'failed' && <p className="mt-2 text-over">{t('docsFailed')}</p>}
                {d.status === 'ready' && (
                  <>
                    <p className="mt-2 max-w-prose">{d.summary}</p>
                    <dl className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
                      {d.facts.map((f) => (
                        <div key={f.label} className="contents">
                          <dt className="text-soft">{f.label}</dt>
                          <dd className="font-medium">{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-4 border-t border-line pt-3 text-sm text-soft">{t('docsMasked', d.masked)}. {t('disclaimer')}</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}
