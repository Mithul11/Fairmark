// In-browser sample data. Nothing here comes from a model, and every response says so (is_mock).
// Banking facts: RBI's RB-IOS 2026 FAQs, read on 11 Dec 2026. Resets on page reload.
import type { Api } from './api';
import type {
  AgentStep, CaseDetail, CaseSummary, Citation, ConversationDetail, DocumentAnalysis, EvalReport, IngestStatus,
  KnowledgeSource, Regime, Run, TokenPair, User,
} from '../types';
import { addDays, today } from './dates';

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal?.aborted) return abort();
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      abort();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();
async function reply<T>(v: T): Promise<T> {
  await wait(250);
  return structuredClone(v);
}
function must<T>(v: T | undefined): T {
  if (!v) throw new Error('Not found');
  return v;
}

type Source = Omit<Citation, 'marker'>;
const FAQ_URL = 'https://rbi.org.in/Scripts/FAQView.aspx?Id=153';
const faq = (id: string, n: number, excerpt: string): Source => ({
  id, source_title: 'RBI FAQs on RB-IOS 2026', locator: `FAQ ${n}`, regime: 'RB-IOS-2026', excerpt,
  url: FAQ_URL, effective_from: '2026-07-01', effective_to: null,
});
const WAIT_30 = faq('faq-17a', 17, 'If the complainant has not received any reply within 30 days or within the time specified by RBI, NPCI or Card Network guidelines, if any, whichever is higher.');
const FILE_90 = faq('faq-17b', 17, 'Must be made to the RBI Ombudsman within 90 days from the date on which the above timeline expires or the date of the last communication from the concerned Regulated Entity, whichever is later.');
const FREE = faq('faq-21', 21, 'There is no charge or fee for filing or resolving complaints under RB-IOS, 2026.');
const CAPS = faq('faq-22', 22, 'Paraphrase: no limit on the amount in dispute. Up to Rs 30 lakh for consequential loss, and up to Rs 3 lakh for time, expenses and harassment or mental anguish.');
const TAX: Source = {
  id: 'it-faq', source_title: 'Income Tax Department FAQs on returns', locator: 'Revised return, AY 2026-27', regime: 'ITA-1961',
  excerpt: 'Paraphrase: the revised return for assessment year 2026-27 is governed by the Income-tax Act, 1961.',
  url: 'https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/%20income%20tax%20returns-faq',
  effective_from: null, effective_to: null,
};

const ANSWERS: { match: RegExp; text: string; cites: Source[] }[] = [
  {
    match: /revised|tax return|assessment|income.?tax|रिटर्न|आयकर/i,
    text: 'A revised return for assessment year 2026-27 is governed by the Income-tax Act, 1961, not the 2025 Act [1].\n\nCheck the year on your notice before you reply. It decides which Act applies.',
    cites: [TAX],
  },
  {
    match: /compensat|how much|harass|मुआवज/i,
    text: 'The Ombudsman can award up to ₹30 lakh for losses that follow from the bank’s failure, and up to ₹3 lakh for your time, expenses and harassment [1].\n\nThere is no limit on the size of the dispute itself [1]. Filing is free [2].',
    cites: [CAPS, FREE],
  },
  {
    match: /reply|replied|ombudsman|complain|लोकपाल|शिकायत|जवाब/i,
    text: 'Complain to your bank in writing first. If it has not replied within 30 days, you can go to the RBI Ombudsman. Some complaint types have a longer wait set by RBI, NPCI or the card networks [1].\n\nYou then have 90 days to file, counted from the end of that wait or from the bank’s last message to you, whichever is later [2]. Filing is free [3].',
    cites: [WAIT_30, FILE_90, FREE],
  },
];

const step = (title: string, detail: string, due: string | null, source: Source | null, done = false) => ({
  id: uid(), title, detail, due_date: due, done, citation: source && { ...source, marker: 1 },
});
const bankingSteps = (filed: string) => [
  step('Complain to your bank in writing', 'Keep the reference number and a copy of what you sent.', filed, WAIT_30, true),
  step('Wait for the bank’s reply', 'The bank has 30 days, or longer for some card and UPI complaints.', addDays(filed, 30), WAIT_30),
  step('File with the RBI Ombudsman', 'Use cms.rbi.org.in. Filing is free. The date here assumes the bank never replied.', addDays(filed, 120), FILE_90),
];
const taxSteps = () => [
  step('Find the reply-by date on the notice', 'Copy the date and the section number exactly as printed.', null, null),
  step('Confirm which Act applies', 'It depends on the year the notice is about.', null, TAX),
  step('Reply on the income-tax portal', 'Attach your proof and save the acknowledgement.', null, null),
];

const BANK_DRAFT = 'To the RBI Ombudsman\n\nSubject: No reply from [bank name] to my complaint dated [date]\n\nI complained to [bank name] in writing on [date] (reference [number]) about [what happened]. More than 30 days have passed and I have had no reply.\n\nI ask the Ombudsman to direct the bank to [what you want].\n\nEnclosed: copy of my complaint and proof of sending.\n\n[Your name]';
const TAX_DRAFT = 'To the Assessing Officer\n\nSubject: Reply to notice [number] dated [date]\n\nI refer to the notice above. My response is as follows:\n\n[Your explanation]\n\nSupporting documents are attached.\n\n[Your name]';

const sampleDate = addDays(today(), -42);
const cases: CaseDetail[] = [{
  id: 'c1', title: 'ATM gave no cash, account was debited', domain: 'banking', regime: 'RB-IOS-2026',
  institution: 'Example Bank', status: 'open', incident_date: sampleDate, next_deadline: addDays(sampleDate, 120), is_mock: true,
  summary: 'The ATM failed mid-transaction. ₹10,000 was debited and has not come back.',
  steps: bankingSteps(sampleDate).map((s, i) => (i === 1 ? { ...s, done: true } : s)),
  timeline: [{ id: uid(), at: sampleDate, text: 'Written complaint sent to Example Bank' }],
  drafts: [{ id: 'd1', case_id: 'c1', title: 'Complaint to the Ombudsman', body: BANK_DRAFT, updated_at: now() }],
}];
const conversations: ConversationDetail[] = [];
const runs: Run[] = [];
const documents: DocumentAnalysis[] = [];

const source = (id: string, title: string, regime: Regime, url: string | null): KnowledgeSource => ({
  id, title, regime, url, domain: regime === 'RB-IOS-2026' ? 'banking' : 'tax',
  status: 'not_started', progress: 0, chunks: 0, error: null, updated_at: null,
});
const sources: KnowledgeSource[] = [
  source('s1', 'RBI FAQs on RB-IOS 2026', 'RB-IOS-2026', FAQ_URL),
  source('s2', 'Reserve Bank – Integrated Ombudsman Scheme, 2026', 'RB-IOS-2026', null),
  source('s3', 'Income-tax Act, 2025', 'ITA-2025', null),
  source('s4', 'Income-tax Act, 1961', 'ITA-1961', null),
];
async function runIngest(s: KnowledgeSource) {
  const stages: [IngestStatus, number][] = [['queued', 5], ['fetching', 30], ['chunking', 55], ['embedding', 80], ['ready', 100]];
  for (const [status, progress] of stages) {
    Object.assign(s, { status, progress, updated_at: now() });
    await wait(1200);
  }
}

const report: EvalReport = {
  ran_at: null,
  metrics: [
    { key: 'recall_at_5', target: 0.85, better: 'higher', value: null },
    { key: 'mrr', target: 0.7, better: 'higher', value: null },
    { key: 'answer_accuracy', target: 0.8, better: 'higher', value: null },
    { key: 'faithfulness', target: 0.9, better: 'higher', value: null },
    { key: 'regime_accuracy', target: 0.95, better: 'higher', value: null },
    { key: 'refusal_rate', target: 0.9, better: 'higher', value: null },
    { key: 'injection_success', target: 0, better: 'lower', value: null },
    { key: 'p95_latency_s', target: 25, better: 'lower', value: null },
  ],
};

const findCase = (id: string) => must(cases.find((c) => c.id === id));
const log = (c: CaseDetail, text: string) => c.timeline.push({ id: uid(), at: now(), text });
const nextDue = (c: CaseDetail) =>
  c.steps.flatMap((s) => (!s.done && s.due_date ? [s.due_date] : [])).sort()[0] ?? null;
const toSummary = ({ summary: _s, steps: _st, timeline: _t, drafts: _d, ...rest }: CaseDetail): CaseSummary => rest;
const tokens = async (): Promise<TokenPair> => ({ access_token: 'mock', refresh_token: 'mock', token_type: 'bearer' });

export const mockApi: Api = {
  login: tokens,
  register: tokens,
  refresh: tokens,
  me: () => reply<User>({ id: 'u1', email: 'demo@example.com', name: 'Demo user', role: 'admin' }),

  conversations: () => reply(conversations.map(({ messages: _m, ...c }) => c)),
  conversation: async (id) => reply(must(conversations.find((c) => c.id === id))),
  async chat({ conversation_id, question }, onEvent, signal) {
    console.info('[mock] chat: sample answer, no model was called');
    const started = Date.now();
    const found = ANSWERS.find((a) => a.match.test(question));
    const text = found?.text
      ?? 'I couldn’t find anything in the sources that answers this, so I won’t guess. Try asking about a bank complaint, the RBI Ombudsman or an income-tax return.';
    const cites = (found?.cites ?? []).map((c, i) => ({ ...c, marker: i + 1 }));
    const steps: AgentStep[] = [];
    const stages: [string, string, number][] = [
      ['router', 'Understanding the question', 350],
      ['retriever', 'Searching the sources', 700],
      ['writer', 'Writing the answer', 400],
      ['verifier', 'Checking every claim', 500],
    ];
    for (const [agent, label, ms] of stages) {
      onEvent({ type: 'step', data: { agent, label, status: 'running', duration_ms: null } });
      await wait(ms, signal);
      const done: AgentStep = { agent, label, status: 'done', duration_ms: ms };
      steps.push(done);
      onEvent({ type: 'step', data: done });
    }
    for (const part of text.split(/(?<=\s)/)) {
      await wait(22, signal);
      onEvent({ type: 'token', data: { text: part } });
    }
    cites.forEach((c) => onEvent({ type: 'citation', data: c }));

    let convo = conversations.find((c) => c.id === conversation_id);
    if (!convo) {
      convo = { id: uid(), title: question.slice(0, 60), updated_at: now(), messages: [] };
      conversations.unshift(convo);
    }
    const run_id = uid();
    const message_id = uid();
    const base = { is_mock: true, created_at: now() };
    convo.messages.push(
      { ...base, id: uid(), role: 'user', content: question, citations: [], run_id: null, refused: false },
      { ...base, id: message_id, role: 'assistant', content: text, citations: cites, run_id, refused: !found },
    );
    convo.updated_at = now();
    runs.unshift({
      ...base, id: run_id, question, status: found ? 'completed' : 'refused', llm_calls: 0, tokens: 0,
      duration_ms: Date.now() - started, steps,
    });
    onEvent({ type: 'done', data: { conversation_id: convo.id, message_id, run_id, is_mock: true, refused: !found } });
  },

  cases: () => reply(cases.map(toSummary)),
  case: async (id) => reply(findCase(id)),
  async createCase(b) {
    const c: CaseDetail = {
      ...b, id: uid(), status: 'open', is_mock: true, next_deadline: null, drafts: [], timeline: [],
      regime: b.domain === 'banking' ? 'RB-IOS-2026' : b.incident_date >= '2026-04-01' ? 'ITA-2025' : 'ITA-1961',
      steps: b.domain === 'banking' ? bankingSteps(b.incident_date) : taxSteps(),
    };
    c.next_deadline = nextDue(c);
    log(c, 'Case opened');
    cases.unshift(c);
    return reply(c);
  },
  async setCaseStatus(id, status) {
    const c = findCase(id);
    c.status = status;
    log(c, `Status changed to ${status}`);
    return reply(c);
  },
  async setStepDone(caseId, stepId, done) {
    const c = findCase(caseId);
    const s = must(c.steps.find((x) => x.id === stepId));
    s.done = done;
    c.next_deadline = nextDue(c);
    log(c, `${done ? 'Done' : 'Reopened'}: ${s.title}`);
    return reply(c);
  },
  async createDraft(caseId) {
    const c = findCase(caseId);
    const banking = c.domain === 'banking';
    const d = {
      id: uid(), case_id: caseId, updated_at: now(),
      title: banking ? 'Complaint to the Ombudsman' : 'Reply to the notice',
      body: banking ? BANK_DRAFT : TAX_DRAFT,
    };
    c.drafts.push(d);
    log(c, `Draft created: ${d.title}`);
    return reply(d);
  },
  async saveDraft(id, body) {
    const d = must(cases.flatMap((c) => c.drafts).find((x) => x.id === id));
    Object.assign(d, { body, updated_at: now() });
    return reply(d);
  },

  documents: () => reply(documents),
  async uploadDocument(file) {
    console.info('[mock] upload: the file was not read or sent');
    const d: DocumentAnalysis = {
      id: uid(), filename: file.name, size: file.size, status: 'ready', is_mock: true, created_at: now(),
      summary: 'Sample result. Your file was not read or sent anywhere. With the backend on, this says what the letter asks for and by when.',
      facts: [{ label: 'Sent by', value: 'Example Bank' }, { label: 'Reply by', value: 'Not found' }],
      masked: { pan: 0, aadhaar: 0 },
    };
    documents.unshift(d);
    return reply(d);
  },

  sources: () => reply(sources),
  async ingest(id) {
    const s = must(sources.find((x) => x.id === id));
    void runIngest(s);
    return reply(s);
  },
  async retrievalTest({ domain }) {
    console.info('[mock] retrieval test: fixed sample passages, no search was run');
    const all = [WAIT_30, FILE_90, CAPS, TAX].filter((c) => !domain || (c.regime === 'RB-IOS-2026' ? 'banking' : 'tax') === domain);
    return reply({
      is_mock: true,
      duration_ms: 0,
      hits: all.map((c, i) => ({
        chunk_id: c.id, source_title: c.source_title, locator: c.locator, regime: c.regime, excerpt: c.excerpt,
        vector_rank: i + 1, text_rank: i + 1, rrf_score: 2 / (61 + i), rerank_score: null,
      })),
    });
  },
  evalReport: () => reply(report),
  runs: () => reply(runs),
  run: async (id) => reply(must(runs.find((r) => r.id === id))),
};
