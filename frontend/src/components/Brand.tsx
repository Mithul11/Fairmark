import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { countdown } from '../lib/countdown';
import { usePrefs } from '../lib/prefs';

// The F is a ruler edge: two long marks for its arms, short ones between. Same shape as the icon in index.html.
const F = 'M14 11h22v5H19v2h5v2h-5v2h12v5H19v2h5v2h-5v2h5v2h-5v2h-5z';

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <p className={`flex items-center gap-2.5 font-bold text-stamp ${large ? 'text-3xl' : 'text-2xl'}`} style={{ fontStretch: '125%' }}>
      <svg viewBox="0 0 48 48" className={`shrink-0 ${large ? 'h-14 w-14' : 'h-10 w-10'}`} aria-hidden="true">
        <g transform="rotate(-5 24 24)">
          <rect x="3" y="3" width="42" height="42" rx="9" className="fill-stamp" />
          <rect x="6" y="6" width="36" height="36" rx="6.5" fill="none" className="stroke-onfill" strokeOpacity="0.5" strokeWidth="1.25" />
          <path className="fill-onfill" d={F} />
        </g>
      </svg>
      Fairmark
    </p>
  );
}

const R = 480;
/** Day 0 is at nine o'clock and the days run clockwise, so day 30 starts at the top. */
const at = (day: number, r: number) => {
  const a = Math.PI + (day / 120) * 2 * Math.PI;
  return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
};
const tick = (day: number) => (day % 10 === 0 ? 46 : day % 5 === 0 ? 34 : 22);

const clampDay = (day: number) => Math.min(120, Math.max(0, day));
/** Degrees clockwise from the top of the seal, from -180 to 180. */
const half = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
function locate(e: PointerEvent<HTMLElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - box.left - box.width / 2;
  const y = e.clientY - box.top - box.height / 2;
  return { deg: half((Math.atan2(y, x) * 180) / Math.PI + 90), fromCentre: Math.hypot(x, y) / (box.width / 2) };
}

/** The 30 + 90 complaint days as a dial. Drag it, click a day, or use the arrow keys. */
export function DaySeal({ className }: { className: string }) {
  const { t } = usePrefs();
  const [turn, setTurn] = useState(30); // part days while dragging
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ deg: number; turn: number; x: number; y: number } | null>(null);

  const day = Math.round(turn);
  const { time, action } = countdown(day, t);

  function down(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { deg: locate(e).deg, turn, x: e.clientX, y: e.clientY };
  }
  function move(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d) return;
    if (!dragging && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; // still a click
    const { deg } = locate(e);
    d.turn = clampDay(d.turn - half(deg - d.deg) / 3);
    d.deg = deg;
    setDragging(true);
    setTurn(d.turn);
  }
  function up(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d) return;
    stop();
    const { deg, fromCentre } = locate(e);
    if (dragging) setTurn(Math.round(d.turn));
    else if (fromCentre > 0.43) setTurn((((Math.round(d.turn + deg / 3)) % 120) + 120) % 120);
  }
  function stop() {
    drag.current = null;
    setDragging(false);
    setTurn(Math.round);
  }
  function key(e: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -120, End: 120 };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    setTurn((n) => clampDay(Math.round(n) + step));
  }

  return (
    <div role="slider" tabIndex={0} aria-label={t('sealLabel')} aria-valuemin={0} aria-valuemax={120} aria-valuenow={day}
      aria-valuetext={`${t('rulerDay', { n: day })}. ${time} ${action}`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop} onKeyDown={key}
      className={`aspect-square touch-pan-y select-none rounded-full ${dragging ? 'cursor-grabbing' : 'cursor-grab'} ${className}`}>
      <svg viewBox="-500 -500 1000 1000" className="pointer-events-none block h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          {[0, 30, 60, 90].map((d) => <path key={d} id={`seal-${d}`} d={`M${at(d, 325)}A325 325 0 0 1 ${at(d + 30, 325)}`} />)}
        </defs>
        <g className="seal-turn">
          <g style={{ transform: `rotate(${(30 - turn) * 3}deg)`, transition: dragging ? 'none' : 'transform 450ms cubic-bezier(.22, 1, .36, 1)' }}>
            <circle r="496" fill="none" className="stroke-stamp" strokeWidth="5" />
            <circle r={R} className="fill-stamp" />
            <path d={`M0 0L${at(0, R)}A${R} ${R} 0 0 1 ${at(30, R)}Z`} className="fill-paper" />
            {Array.from({ length: 120 }, (_, d) => (
              <path key={d} d={`M${at(d, R - 8)}L${at(d, R - tick(d))}`}
                className={d < 30 ? 'stroke-ink' : 'stroke-onfill'} strokeWidth={d % 10 === 0 ? 4 : 2.5} />
            ))}
            {[10, 20, 40, 50, 60, 70, 80, 90, 100, 110].map((d) => (
              <text key={d} transform={`rotate(${d * 3 - 90}) translate(0 -398)`} textAnchor="middle" fontSize="30"
                className={`font-semibold ${d < 30 ? 'fill-ink' : 'fill-onfill'}`}>{d}</text>
            ))}
            {[0, 30, 60, 90].map((d) => (
              <text key={d} fontSize="28" className={`font-semibold ${d === 0 ? 'fill-ink' : 'fill-onfill'}`}>
                <textPath href={`#seal-${d}`} startOffset="50%" textAnchor="middle">{t(d === 0 ? 'rulerBank' : 'rulerYou')}</textPath>
              </text>
            ))}
          </g>
        </g>
        <path d="M-22 -508H22L0 -448Z" className="fill-over stroke-stamp-wash" strokeWidth="5" strokeLinejoin="round" />
        <circle r="215" className="fill-stamp-wash" />
        <circle r="200" fill="none" className="stroke-stamp" strokeWidth="4" />
        <g textAnchor="middle" className="fill-ink font-semibold">
          <text y="-78" fontSize="72" className="fill-stamp font-bold" style={{ fontStretch: '115%' }}>{t('rulerDay', { n: day })}</text>
          <text y="-28" fontSize="32">{time}</text>
          <text y="8" fontSize="28">{action}</text>
        </g>
      </svg>
    </div>
  );
}
