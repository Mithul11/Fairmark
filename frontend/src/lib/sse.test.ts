// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ChatEvent } from '../types';
import { readSse } from './sse';

const bytes = (s: string) => new TextEncoder().encode(s);
const done = { conversation_id: 'c', message_id: 'm', run_id: 'r', is_mock: false, refused: false };
const token = (text: string) => `event: token\ndata: ${JSON.stringify({ text })}\n\n`;
const DONE = `event: done\ndata: ${JSON.stringify(done)}\n\n`;

function streamOf(chunks: Uint8Array[], end: 'close' | 'hang' | 'drop' = 'close') {
  const queue = [...chunks];
  return new ReadableStream<Uint8Array>({
    pull(c) {
      const next = queue.shift();
      if (next) c.enqueue(next);
      else if (end === 'close') c.close();
      else if (end === 'drop') c.error(new TypeError('network error'));
      else return new Promise(() => {});
    },
  });
}

async function read(body: ReadableStream<Uint8Array>, idleMs?: number) {
  const events: ChatEvent[] = [];
  const error: unknown = await readSse(body, (e) => events.push(e), idleMs).then(() => null, (e: unknown) => e);
  return { events, error };
}
const whole = [{ type: 'token', data: { text: 'Hi ₹5' } }, { type: 'done', data: done }];

describe('readSse', () => {
  it('reads several events from one chunk', async () => {
    expect(await read(streamOf([bytes(token('Hi ₹5') + DONE)]))).toEqual({ events: whole, error: null });
  });

  it('joins events split at every byte, including inside a ₹', async () => {
    const all = bytes(token('Hi ₹5') + DONE);
    expect(await read(streamOf([...all].map((b) => Uint8Array.of(b))))).toEqual({ events: whole, error: null });
  });

  it('accepts CRLF line endings split at every byte', async () => {
    const all = bytes((token('Hi ₹5') + DONE).replace(/\n/g, '\r\n'));
    expect(await read(streamOf([...all].map((b) => Uint8Array.of(b))))).toEqual({ events: whole, error: null });
  });

  it('joins several data lines', async () => {
    const { events } = await read(streamOf([bytes('event: token\ndata: {"text":\ndata: "a"}\n\n' + DONE)]));
    expect(events[0]).toEqual({ type: 'token', data: { text: 'a' } });
  });

  it('ignores heartbeats and unknown events', async () => {
    const body = streamOf([bytes(`: ping\n\nevent: ping\ndata: {}\n\n${token('Hi ₹5')}: ping\n\n${DONE}`)]);
    expect(await read(body)).toEqual({ events: whole, error: null });
  });

  it('stops at done without waiting for the connection to close', async () => {
    expect((await read(streamOf([bytes(DONE)], 'hang'), 5_000)).error).toBeNull();
  });

  it('treats an error event as the end', async () => {
    const data = { code: 'x', message: 'No', request_id: 'q' };
    const { events, error } = await read(streamOf([bytes(`event: error\ndata: ${JSON.stringify(data)}\n\n`)]));
    expect(events).toEqual([{ type: 'error', data }]);
    expect(error).toBeNull();
  });

  it.each([
    ['ends early', streamOf([bytes(token('a'))])],
    ['drops', streamOf([bytes(token('a'))], 'drop')],
    ['sends broken JSON', streamOf([bytes(`${token('a')}event: token\ndata: {oops\n\n`)])],
  ])('keeps what arrived and reports an interruption when the stream %s', async (_, body) => {
    const { events, error } = await read(body);
    expect(events).toEqual([{ type: 'token', data: { text: 'a' } }]);
    expect(error).toMatchObject({ code: 'stream_interrupted' });
  });

  it('times out after a silence', async () => {
    const { events, error } = await read(streamOf([bytes(token('a'))], 'hang'), 20);
    expect(events).toHaveLength(1);
    expect(error).toMatchObject({ code: 'stream_timeout' });
  });

  it('lets heartbeats keep a slow stream alive', async () => {
    vi.useFakeTimers();
    try {
      let n = 0;
      const body = new ReadableStream<Uint8Array>({
        async pull(c) {
          await new Promise((r) => setTimeout(r, 20_000));
          c.enqueue(bytes(++n < 4 ? ': ping\n\n' : DONE));
        },
      });
      const result = read(body, 30_000);
      await vi.advanceTimersByTimeAsync(120_000);
      expect((await result).error).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
