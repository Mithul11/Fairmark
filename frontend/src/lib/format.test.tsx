import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Answer } from '../components/Answer';
import type { Message } from '../types';
import { FormattedAnswer, parseBlocks, parseInline } from './format';

describe('parseBlocks', () => {
  it('splits paragraphs on blank lines and keeps single line breaks', () => {
    expect(parseBlocks('One\ntwo\n\nThree')).toEqual([{ type: 'p', text: 'One\ntwo' }, { type: 'p', text: 'Three' }]);
  });

  it('reads a numbered list after a paragraph', () => {
    expect(parseBlocks('Do this:\n1. First\n2) Second')).toEqual([
      { type: 'p', text: 'Do this:' },
      { type: 'ol', start: 1, items: ['First', 'Second'] },
    ]);
  });

  it('keeps one list across blank lines and joins wrapped lines', () => {
    expect(parseBlocks('1. First\n   more\n\n2. Second')).toEqual([{ type: 'ol', start: 1, items: ['First more', 'Second'] }]);
  });

  it('keeps the number when a paragraph interrupts a list', () => {
    expect(parseBlocks('1. A\n\nNote\n\n2. B').at(-1)).toEqual({ type: 'ol', start: 2, items: ['B'] });
  });

  it('does not read a year or a section number as a list', () => {
    expect(parseBlocks('2026. A new Act.')[0].type).toBe('p');
    expect(parseBlocks('139(8A) applies')[0].type).toBe('p');
  });

  it('reads bullets, and bold at the start of a line is not a bullet', () => {
    expect(parseBlocks('- A\n- B')).toEqual([{ type: 'ul', items: ['A', 'B'] }]);
    expect(parseBlocks('**Note** this')[0].type).toBe('p');
  });
});

describe('parseInline', () => {
  it('finds bold, citations, and a citation inside bold', () => {
    expect(parseInline('a **b [1]** c [12].')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'bold', children: [{ type: 'text', text: 'b ' }, { type: 'cite', n: 1 }] },
      { type: 'text', text: ' c ' },
      { type: 'cite', n: 12 },
      { type: 'text', text: '.' },
    ]);
  });

  it.each(['half **bold', '2 ** 3 ** 4', '[name]'])('leaves %j as it is', (s) => {
    expect(parseInline(s)).toEqual([{ type: 'text', text: s }]);
  });
});

describe('FormattedAnswer', () => {
  it('links only the markers that have a source', () => {
    const onCite = vi.fn();
    const { container } = render(<FormattedAnswer text="Yes [1], no [2]." known={new Set([1])} onCite={onCite} />);
    fireEvent.click(screen.getByRole('button', { name: 'See source 1' }));
    expect(onCite).toHaveBeenCalledWith(1);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(container).toHaveTextContent('Yes [1], no [2].');
  });

  it('renders lists and bold, and shows HTML as plain text', () => {
    const { container } = render(<FormattedAnswer text={'3. **A**\n4. <img src=x>'} known={new Set()} onCite={() => {}} />);
    expect(screen.getByRole('list')).toHaveAttribute('start', '3');
    expect(screen.getByText('A').tagName).toBe('STRONG');
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('Answer', () => {
  const m: Message = {
    id: 'm', role: 'assistant', content: 'Hello', citations: [], run_id: null, is_mock: true, refused: false, created_at: '',
  };

  it.each(['streaming', 'unfinished', 'done'] as const)('shows the sample tag and disclaimer when %s', (state) => {
    render(<MemoryRouter><Answer m={m} question="Q" state={state} /></MemoryRouter>);
    expect(screen.getByText('Sample answer')).toBeInTheDocument();
    expect(screen.getByText(/not legal or tax advice/)).toBeInTheDocument();
    expect(screen.queryByText(/not checked/) !== null).toBe(state === 'unfinished');
  });
});
