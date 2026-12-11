import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import type { Draft } from '../types';
import { ErrorState } from './ErrorState';
import { Field } from './ui';

/** The disclaimer lives here so that no page can show a draft without it. */
export function DraftEditor({ draft }: { draft: Draft }) {
  const { t } = usePrefs();
  const queryClient = useQueryClient();
  const [body, setBody] = useState(draft.body);
  const [copied, setCopied] = useState(false);
  const save = useMutation({
    mutationFn: (text: string) => api.saveDraft(draft.id, text),
    onSuccess(saved, sent) {
      // Saving masks long numbers, so show what was stored, unless more was typed meanwhile.
      setBody((current) => (current === sent ? saved.body : current));
      void queryClient.invalidateQueries({ queryKey: ['case', draft.case_id] });
    },
  });
  const copyText = () => navigator.clipboard.writeText(body).then(() => setCopied(true), () => setCopied(false));
  return (
    <div className="sheet flex flex-col gap-3 p-5">
      <Field label={draft.title} hint={t('draftHint')}>
        <textarea className="field" rows={14} value={body} onChange={(e) => { setBody(e.target.value); setCopied(false); }} />
      </Field>
      {save.error && <ErrorState error={save.error} />}
      <div className="flex gap-3" aria-live="polite">
        <button className="btn" disabled={save.isPending || body === draft.body} onClick={() => save.mutate(body)}>
          {save.isSuccess && body === draft.body ? t('draftSaved') : t('draftSave')}
        </button>
        <button className="btn-quiet" onClick={() => void copyText()}>{t(copied ? 'draftCopied' : 'draftCopy')}</button>
      </div>
      <p className="border-t border-line pt-3 text-sm text-soft">{t('disclaimer')}</p>
    </div>
  );
}
