import { Link } from 'react-router-dom';
import { USE_MOCKS } from '../lib/api';
import { FormattedAnswer } from '../lib/format';
import { usePrefs } from '../lib/prefs';
import type { Message } from '../types';
import { CitationCard, MockTag } from './ui';

export interface AnswerProps {
  m: Message;
  question: string;
  /** streaming: still arriving. unfinished: stopped or cut off, so the verifier never checked it. */
  state?: 'streaming' | 'unfinished' | 'done';
}

/** The sample tag and the disclaimer live here so that no page can show an answer without them. */
export function Answer({ m, question, state = 'done' }: AnswerProps) {
  const { t } = usePrefs();
  const known = new Set(m.citations.map((c) => c.marker));
  const cardId = (n: number) => `cite-${m.id}-${n}`;
  const show = (n: number) => {
    const el = document.getElementById(cardId(n));
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  };
  // is_mock only arrives when an answer finishes, so mock mode is checked as well.
  const isMock = m.is_mock || USE_MOCKS;
  const note = state === 'unfinished' ? t('unfinished') : m.refused ? t('refused') : null;

  return (
    <article className="sheet p-5" aria-busy={state === 'streaming'}>
      {(isMock || note) && (
        <p className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
          {isMock && <MockTag answer />}
          {note}
        </p>
      )}
      <FormattedAnswer text={m.content} known={known} onCite={show} />
      {m.citations.length > 0 && (
        <section className="mt-5 flex flex-col gap-3">
          <h3 className="text-lg font-semibold">{t('sources')}</h3>
          {m.citations.map((c) => <CitationCard key={c.id} id={cardId(c.marker)} c={c} />)}
        </section>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-sm text-soft">{t('disclaimer')}</p>
        {state === 'done' && !m.refused && <Link className="btn-quiet" to="/cases?new=1" state={{ question }}>{t('saveCase')}</Link>}
      </div>
    </article>
  );
}
