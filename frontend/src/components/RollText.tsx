import type { CSSProperties } from 'react';

const step = (i: number) => ({ '--i': i }) as CSSProperties;

/** Letters roll when the enclosing link is hovered or focused. Screen readers get the plain text. */
export function RollText({ text }: { text: string }) {
  return (
    <span className="relative">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="roll">
        {Array.from(text, (c, i) => <span key={i} className="roll-char" data-char={c} style={step(i)}>{c}</span>)}
      </span>
    </span>
  );
}

/** Words spring in once, when the heading first appears. */
export function RevealText({ text }: { text: string }) {
  return text.split(' ').map((word, i) => (
    <span key={i}>{i > 0 && ' '}<span className="reveal-word" style={step(Math.min(i, 10))}>{word}</span></span>
  ));
}
