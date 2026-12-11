import type {
  ApiErrorBody, CaseCreate, CaseDetail, CaseStatus, CaseSummary, ChatEvent, ChatRequest, Conversation,
  ConversationDetail, DocumentAnalysis, Draft, EvalReport, KnowledgeSource, LoginRequest, RegisterRequest,
  RetrievalTestRequest, RetrievalTestResponse, Run, TokenPair, User,
} from '../types';
import { maskNumbers } from './mask';
import { mockApi } from './mock';
import { readSse, StreamError, withTimeout } from './sse';

export interface Api {
  login(b: LoginRequest): Promise<TokenPair>;
  register(b: RegisterRequest): Promise<TokenPair>;
  refresh(token: string): Promise<TokenPair>;
  me(): Promise<User>;
  conversations(): Promise<Conversation[]>;
  conversation(id: string): Promise<ConversationDetail>;
  chat(b: ChatRequest, onEvent: (e: ChatEvent) => void, signal: AbortSignal): Promise<void>;
  cases(): Promise<CaseSummary[]>;
  case(id: string): Promise<CaseDetail>;
  createCase(b: CaseCreate): Promise<CaseDetail>;
  setCaseStatus(id: string, status: CaseStatus): Promise<CaseDetail>;
  setStepDone(caseId: string, stepId: string, done: boolean): Promise<CaseDetail>;
  createDraft(caseId: string): Promise<Draft>;
  saveDraft(id: string, body: string): Promise<Draft>;
  documents(): Promise<DocumentAnalysis[]>;
  uploadDocument(file: File): Promise<DocumentAnalysis>;
  sources(): Promise<KnowledgeSource[]>;
  ingest(id: string): Promise<KnowledgeSource>;
  retrievalTest(b: RetrievalTestRequest): Promise<RetrievalTestResponse>;
  evalReport(): Promise<EvalReport>;
  runs(): Promise<Run[]>;
  run(id: string): Promise<Run>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public requestId: string | null,
  ) {
    super(message);
  }
}

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const BASE = `${import.meta.env.VITE_API_BASE ?? ''}/api/v1`;
const REFRESH_KEY = 'fairmark.refresh';

// The access token stays in memory. The refresh token lasts until the tab closes.
let accessToken: string | null = null;
let onSignedOut: () => void = () => {};
let refreshing: Promise<boolean> | null = null;

export const session = {
  set(t: TokenPair) {
    accessToken = t.access_token;
    sessionStorage.setItem(REFRESH_KEY, t.refresh_token);
  },
  clear() {
    accessToken = null;
    sessionStorage.removeItem(REFRESH_KEY);
  },
  onSignedOut(fn: () => void) {
    onSignedOut = fn;
  },
  /** Single-flight, so parallel 401s trigger one refresh. False only when the session is really over. */
  renew(): Promise<boolean> {
    refreshing ??= (async () => {
      const token = sessionStorage.getItem(REFRESH_KEY);
      if (!token) return false;
      try {
        session.set(await api.refresh(token));
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          session.clear();
          return false;
        }
        throw e; // network or server trouble: keep the session
      }
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  },
};

async function send(path: string, init: RequestInit = {}, auth = true): Promise<Response> {
  const go = () => {
    const headers = new Headers(init.headers);
    if (typeof init.body === 'string') headers.set('Content-Type', 'application/json');
    if (auth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    return fetch(BASE + path, { ...init, headers });
  };
  let res = await go();
  if (res.status === 401 && auth) {
    if (await session.renew()) res = await go();
    else onSignedOut();
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as Partial<ApiErrorBody> | null;
    throw new ApiError(
      res.status,
      body?.error?.code ?? 'http_error',
      body?.error?.message ?? `Request failed (${res.status})`,
      body?.error?.request_id ?? res.headers.get('X-Request-ID'),
    );
  }
  return res;
}

const get = async <T>(path: string): Promise<T> => (await send(path)).json();
const write = async <T>(method: string, path: string, body?: unknown, auth = true): Promise<T> =>
  (await send(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }, auth)).json();
const enc = encodeURIComponent;

const liveApi: Api = {
  login: (b) => write('POST', '/auth/login', b, false),
  register: (b) => write('POST', '/auth/register', b, false),
  refresh: (refresh_token) => write('POST', '/auth/refresh', { refresh_token }, false),
  me: () => get('/auth/me'),
  conversations: () => get('/conversations'),
  conversation: (id) => get(`/conversations/${enc(id)}`),
  async chat(b, onEvent, signal) {
    // Own controller, so a timed-out request is closed instead of left hanging.
    const request = new AbortController();
    const stop = () => request.abort();
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop);
    try {
      const res = await withTimeout(send('/chat/stream', {
        method: 'POST', body: JSON.stringify(b), signal: request.signal, headers: { Accept: 'text/event-stream' },
      }));
      if (!res.body) throw new StreamError('stream_interrupted');
      await readSse(res.body, onEvent);
    } finally {
      signal.removeEventListener('abort', stop);
      stop();
    }
  },
  cases: () => get('/cases'),
  case: (id) => get(`/cases/${enc(id)}`),
  createCase: (b) => write('POST', '/cases', b),
  setCaseStatus: (id, status) => write('PATCH', `/cases/${enc(id)}`, { status }),
  setStepDone: (c, s, done) => write('PATCH', `/cases/${enc(c)}/steps/${enc(s)}`, { done }),
  createDraft: (id) => write('POST', `/cases/${enc(id)}/drafts`),
  saveDraft: (id, body) => write('PUT', `/drafts/${enc(id)}`, { body }),
  documents: () => get('/documents'),
  async uploadDocument(file) {
    const form = new FormData();
    form.append('file', file);
    return (await send('/documents', { method: 'POST', body: form })).json();
  },
  sources: () => get('/admin/sources'),
  ingest: (id) => write('POST', `/admin/sources/${enc(id)}/ingest`),
  retrievalTest: (b) => write('POST', '/admin/retrieval-test', b),
  evalReport: () => get('/admin/eval'),
  runs: () => get('/admin/runs'),
  run: (id) => get(`/admin/runs/${enc(id)}`),
};

const raw: Api = USE_MOCKS ? mockApi : liveApi;

// Free text is masked here, so mock and live mode behave the same.
export const api: Api = {
  ...raw,
  chat: (b, onEvent, signal) => raw.chat({ ...b, question: maskNumbers(b.question) }, onEvent, signal),
  createCase: (b) =>
    raw.createCase({
      ...b,
      title: maskNumbers(b.title),
      institution: maskNumbers(b.institution),
      summary: maskNumbers(b.summary),
    }),
  saveDraft: (id, body) => raw.saveDraft(id, maskNumbers(body)),
  retrievalTest: (b) => raw.retrievalTest({ ...b, query: maskNumbers(b.query) }),
};
