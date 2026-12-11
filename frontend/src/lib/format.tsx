import type { ReactNode } from 'react';
import { usePrefs } from './prefs';

// Formats the small subset of Markdown that answers use. React escapes the text, so no HTML gets through.

export type Inline = { type: 'text'; text: string } | { type: 'bold'; children: Inline[] } | { type: 'cite'; n: number };
export type Block =
  | { type: 'p'; text: string }
  | { type: 'ol'; start: number; items: string[] }
  | { type: 'ul'; items: string[] };

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let from = 0;
  // An unclosed ** stays as typed, which is what a half-streamed answer needs.
  for (const m of text.matchAll(/\*\*(?=\S)(.+?)(?<=\S)\*\*|\[(\d+)\]/g)) {
    if (m.index > from) out.push({ type: 'text', text: text.slice(from, m.index) });
    out.push(m[1] !== undefined ? { type: 'bold', children: parseInline(m[1]) } : { type: 'cite', n: Number(m[2]) });
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push({ type: 'text', text: text.slice(from) });
  return out;
}

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let gap = true; // a blank line came before this one
  for (const line of text.split('\n')) {
    if (!line.trim()) {
      gap = true;
      continue;
    }
    const last = blocks.at(-1);
    const numbered = /^\s*(\d{1,3})[.)]\s+(.+)$/.exec(line);
    const bullet = /^\s*[-*•]\s+(.+)$/.exec(line);
    if (numbered) {
      if (last?.type === 'ol') last.items.push(numbered[2]);
      else blocks.push({ type: 'ol', start: Number(numbered[1]), items: [numbered[2]] });
    } else if (bullet) {
      if (last?.type === 'ul') last.items.push(bullet[1]);
      else blocks.push({ type: 'ul', items: [bullet[1]] });
    } else if (gap || !last) {
      blocks.push({ type: 'p', text: line });
    } else if (last.type === 'p') {
      last.text += `\n${line}`;
    } else {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
    }
    gap = false;
  }
  return blocks;
}

interface Props { text: string; known: Set<number>; onCite: (n: number) => void }

/** Markers become buttons only if their source has arrived. */
export function FormattedAnswer({ text, known, onCite }: Props) {
  const { t } = usePrefs();
  const inline = (nodes: Inline[]): ReactNode[] =>
    nodes.map((node, i) => {
      if (node.type === 'text') return node.text;
      if (node.type === 'bold') return <strong key={i}>{inline(node.children)}</strong>;
      return known.has(node.n) ? (
        <button key={i} type="button" className="rounded bg-stamp-wash px-1 font-semibold text-stamp hover:underline"
          aria-label={t('seeSource', { n: node.n })} onClick={() => onCite(node.n)}>[{node.n}]</button>
      ) : `[${node.n}]`;
    });
  const items = (list: string[]) => list.map((item, i) => <li key={i}>{inline(parseInline(item))}</li>);

  return (
    <div className="max-w-prose space-y-4 break-words">
      {parseBlocks(text).map((b, i) =>
        b.type === 'ol' ? <ol key={i} start={b.start} className="list-decimal space-y-1 pl-6">{items(b.items)}</ol>
        : b.type === 'ul' ? <ul key={i} className="list-disc space-y-1 pl-6">{items(b.items)}</ul>
        : <p key={i} className="whitespace-pre-line">{inline(parseInline(b.text))}</p>)}
    </div>
  );
}
