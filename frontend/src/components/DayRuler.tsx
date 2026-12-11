import { Check } from 'lucide-react';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { countdown } from '../lib/countdown';
import { addDays, daysBetween, formatDate, today } from '../lib/dates';
import { usePrefs } from '../lib/prefs';

// RBI FAQs on RB-IOS 2026, FAQ 17: 30 days for the bank to reply, then 90 days to file.
const WAIT = 30;
const TOTAL = 120;
const TICKS = Array.from({ length: TOTAL + 1 }, (_, i) => i);
const KEY_DAYS = [[0, 'keySent'], [WAIT, 'keyBank'], [TOTAL, 'keyLast']] as const;
const clamp = (day: number) => Math.min(TOTAL, Math.max(0, day));
// The scale has no padding, so every position is a plain percentage.
const pct = (day: number) => `${(day / TOTAL) * 100}%`;

/**
 * Shows where today falls in the 30 + 90 days that follow a written complaint to a bank.
 * The stamp and the red needle always mean today. Sliding along the ruler only changes the countdown beside the stamp.
 */
export function DayRuler({ start }: { start: string }) {
  const { t } = usePrefs();
  const [picked, setPicked] = useState<number | null>(null); // null means today
  const [hovered, setHovered] = useState<number | null>(null);
  const day = daysBetween(start, today());
  const date = (n: number) => formatDate(addDays(start, n));
  const verdict =
    day < 0 ? t('rulerFuture')
    : day <= WAIT ? t('rulerWait', { date: date(WAIT) })
    : day <= TOTAL ? t('rulerFile', { date: date(TOTAL) })
    : t('rulerClosed', { date: date(TOTAL) });

  const pick = (n: number) => setPicked(n === day ? null : n);
  const preview = hovered ?? picked;
  const shown = preview ?? day;
  const inRange = shown >= 0 && shown <= TOTAL;
  const { time, action } = countdown(clamp(shown), t);
  const when = preview === null || preview === day ? `${t('rulerToday')}, ${date(day)}` : `${t('rulerOn', { date: date(shown) })}`;

  const dayAt = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return clamp(Math.round(((e.clientX - box.left) / box.width) * TOTAL));
  };
  function down(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHovered(null);
    pick(dayAt(e));
  }
  function move(e: PointerEvent<HTMLElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(dayAt(e));
    else if (e.pointerType === 'mouse') setHovered(dayAt(e));
  }
  function key(e: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -TOTAL, End: TOTAL };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    setHovered(null);
    pick(clamp(clamp(picked ?? day) + step));
  }

  return (
    <div>
      <div className="flex min-h-28 flex-wrap items-center gap-x-8 gap-y-4">
        <p key={verdict + day} className="stamp" role="status">
          {day >= 0 && <span className="block text-2xl font-bold leading-tight">{t('rulerDay', { n: day })}</span>}
          <span className="block font-semibold">{verdict}</span>
        </p>
        {inRange && (
          <div>
            <p className="text-soft">{when}{preview !== null && preview !== day && `, ${t('rulerDay', { n: shown }).toLowerCase()}`}</p>
            <p className="text-4xl font-bold leading-tight tabular-nums text-stamp" style={{ fontStretch: '115%' }}>{time}</p>
            <p className="font-medium">{action}</p>
          </div>
        )}
        {picked !== null && <button className="btn-quiet" onClick={() => setPicked(null)}>{t('rulerBack')}</button>}
      </div>

      <div role="slider" tabIndex={0} aria-label={t('sealLabel')} aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={clamp(picked ?? day)}
        aria-valuetext={`${t('rulerDay', { n: clamp(picked ?? day) })}, ${date(clamp(picked ?? day))}. ${countdown(clamp(picked ?? day), t).time} ${countdown(clamp(picked ?? day), t).action}`}
        onPointerDown={down} onPointerMove={move} onPointerLeave={() => setHovered(null)} onKeyDown={key}
        className="relative mt-14 h-20 cursor-ew-resize touch-pan-y select-none">
        <div className="absolute inset-y-0 left-0 border-2 border-r-0 border-ink bg-paper" style={{ width: pct(WAIT) }} />
        <div className="absolute inset-y-0 right-0 border-2 border-ink bg-stamp-wash" style={{ left: pct(WAIT) }} />
        {day > 0 && <div className="ruler-fill absolute inset-y-0 left-0 bg-stamp/40" style={{ width: pct(clamp(day)) }} />}
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${TOTAL} 80`} preserveAspectRatio="none" aria-hidden="true">
          {TICKS.map((i) => (
            <line key={i} x1={i} x2={i} y1={0} y2={(i % 30 === 0 ? 42 : i % 10 === 0 ? 28 : i % 5 === 0 ? 19 : 12) + (i === preview ? 16 : 0)}
              className={`transition-all ${preview !== null && Math.abs(i - preview) < 3 ? 'stroke-stamp' : 'stroke-ink'}`}
              strokeWidth={preview !== null && Math.abs(i - preview) < 3 ? 3 : i % 10 === 0 ? 1.5 : 1} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {[30, 60, 90].map((n) => (
          <span key={n} aria-hidden="true" className="absolute bottom-0.5 pl-1.5 font-semibold" style={{ left: pct(n) }}>{n}</span>
        ))}
        {day >= 0 && day <= TOTAL && (
          <div className="absolute -top-3 bottom-0 w-1 -translate-x-1/2 bg-over" style={{ left: pct(day) }}>
            <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-over">
              <span className="ruler-ping absolute inset-0 rounded-full bg-over" />
            </span>
            <span className="absolute -top-9 text-sm font-semibold text-over" style={{ transform: `translateX(-${pct(day)})` }}>{t('rulerToday')}</span>
          </div>
        )}
        {preview !== null && preview !== day && (
          <div aria-hidden="true" className="pointer-events-none absolute -top-3 bottom-0 w-1 -translate-x-1/2 bg-stamp" style={{ left: pct(preview) }}>
            <span className="absolute -top-9 whitespace-nowrap rounded-md bg-stamp px-2.5 py-1 font-semibold text-onfill"
              style={{ transform: `translateX(-${pct(preview)})` }}>{t('rulerDay', { n: preview })}</span>
          </div>
        )}
      </div>
      <div className="mt-1 flex gap-3 text-sm leading-tight">
        <span style={{ width: pct(WAIT) }} className="shrink-0">{t('rulerBank')}</span>
        <span className="font-medium text-stamp">{t('rulerYou')}</span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {KEY_DAYS.map(([n, label]) => (
          <button key={n} aria-pressed={picked === n} onClick={() => pick(n)}
            className={`rounded-md border-2 px-4 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-stamp ${picked === n ? 'border-stamp bg-stamp text-onfill' : 'border-line bg-paper'}`}>
            <span className="flex items-center gap-1.5 text-sm">{day > n && <Check size={15} aria-hidden />}{t(label)}</span>
            <span className="block text-lg font-semibold">{date(n)}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 font-medium">{t('rulerHint')}</p>
      <p className="mt-3 max-w-prose text-sm text-soft">
        {t('rulerNote')}{' '}
        <a className="underline" href="https://rbi.org.in/Scripts/FAQView.aspx?Id=153" target="_blank" rel="noopener noreferrer">
          {t('rulerSource')}
        </a>
      </p>
    </div>
  );
}
