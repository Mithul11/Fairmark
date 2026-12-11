import type { ChatEvent } from '../types';

export class StreamError extends Error {
  constructor(public code: 'stream_interrupted' | 'stream_timeout') {
    super(code);
  }
}

/** Longest silence before giving up. Any data counts, so heartbeats keep a slow answer alive. */
export const IDLE_MS = 30_000;

export function withTimeout<T>(promise: Promise<T>, ms = IDLE_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new StreamError('stream_timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const EVENTS = new Set(['step', 'token', 'citation', 'done', 'error']);

function parseFrame(frame: string): ChatEvent | null {
  let type = '';
  const data: string[] = [];
  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) type = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
  }
  // Heartbeats are comment lines or unknown events.
  if (!EVENTS.has(type) || data.length === 0) return null;
  try {
    return { type, data: JSON.parse(data.join('\n')) } as ChatEvent;
  } catch {
    throw new StreamError('stream_interrupted');
  }
}

/** Reads an SSE body until a done or error event. Throws StreamError if it drops or goes quiet first. */
export async function readSse(
  body: ReadableStream<Uint8Array>,
  onEvent: (e: ChatEvent) => void,
  idleMs = IDLE_MS,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await withTimeout(reader.read(), idleMs).catch((e: unknown) => {
        // A dropped connection surfaces as a TypeError. Aborts and timeouts pass through.
        throw e instanceof TypeError ? new StreamError('stream_interrupted') : e;
      });
      buffer += decoder.decode(value, { stream: !done });
      // Keep a trailing \r back, in case its \n arrives in the next read.
      const held = !done && buffer.endsWith('\r') ? '\r' : '';
      buffer = (held ? buffer.slice(0, -1) : buffer).replace(/\r\n|\r/g, '\n');
      let end: number;
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const event = parseFrame(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        if (!event) continue;
        onEvent(event);
        if (event.type === 'done' || event.type === 'error') return;
      }
      buffer += held;
      if (done) throw new StreamError('stream_interrupted');
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}
