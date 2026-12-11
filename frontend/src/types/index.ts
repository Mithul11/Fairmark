// The API contract. The backend must match these shapes.
// Dates: "YYYY-MM-DD". Timestamps: ISO 8601 with offset.

export type Lang = 'en' | 'hi';
export type Domain = 'banking' | 'tax';
export type Regime = 'RB-IOS-2026' | 'ITA-2025' | 'ITA-1961';

export interface ApiErrorBody {
  error: { code: string; message: string; request_id: string; details: unknown };
}

// Auth
export interface User { id: string; email: string; name: string; role: 'user' | 'admin' }
export interface TokenPair { access_token: string; refresh_token: string; token_type: 'bearer' }
export interface LoginRequest { email: string; password: string }
export interface RegisterRequest extends LoginRequest { name: string }

// Chat
export interface Citation {
  id: string;
  marker: number; // matches [1], [2] in the answer text
  source_title: string;
  locator: string; // "Section 263(5)", "FAQ 17"
  regime: Regime;
  excerpt: string;
  url: string | null;
  effective_from: string | null;
  effective_to: string | null;
}
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  run_id: string | null;
  is_mock: boolean;
  refused: boolean;
  created_at: string;
}
export interface Conversation { id: string; title: string; updated_at: string }
export interface ConversationDetail extends Conversation { messages: Message[] }
export interface ChatRequest { conversation_id: string | null; question: string; lang: Lang }

export type StepStatus = 'running' | 'done' | 'failed';
export interface AgentStep { agent: string; label: string; status: StepStatus; duration_ms: number | null }
export interface ChatDone {
  conversation_id: string;
  message_id: string;
  run_id: string;
  is_mock: boolean;
  refused: boolean;
}
export type ChatEvent =
  | { type: 'step'; data: AgentStep }
  | { type: 'token'; data: { text: string } }
  | { type: 'citation'; data: Citation }
  | { type: 'done'; data: ChatDone }
  | { type: 'error'; data: { code: string; message: string; request_id: string } };

// Cases
export type CaseStatus = 'open' | 'waiting' | 'escalated' | 'resolved';
export interface CaseSummary {
  id: string;
  title: string;
  domain: Domain;
  regime: Regime;
  institution: string;
  status: CaseStatus;
  incident_date: string; // banking: date of the written complaint; tax: date on the notice
  next_deadline: string | null;
  is_mock: boolean;
}
export interface EscalationStep {
  id: string;
  title: string;
  detail: string;
  due_date: string | null;
  done: boolean;
  citation: Citation | null;
}
export interface TimelineEvent { id: string; at: string; text: string }
export interface Draft { id: string; case_id: string; title: string; body: string; updated_at: string }
export interface CaseDetail extends CaseSummary {
  summary: string;
  steps: EscalationStep[];
  timeline: TimelineEvent[];
  drafts: Draft[];
}
export interface CaseCreate {
  title: string;
  domain: Domain;
  institution: string;
  incident_date: string;
  summary: string;
}

// Documents
export interface DocumentFact { label: string; value: string }
export interface DocumentAnalysis {
  id: string;
  filename: string;
  size: number;
  status: 'processing' | 'ready' | 'failed';
  summary: string;
  facts: DocumentFact[];
  masked: { pan: number; aadhaar: number };
  is_mock: boolean;
  created_at: string;
}

// Admin
export type IngestStatus = 'not_started' | 'queued' | 'fetching' | 'chunking' | 'embedding' | 'ready' | 'failed';
export interface KnowledgeSource {
  id: string;
  title: string;
  domain: Domain;
  regime: Regime;
  url: string | null;
  status: IngestStatus;
  progress: number; // 0 to 100
  chunks: number;
  error: string | null;
  updated_at: string | null;
}
export interface RetrievalTestRequest { query: string; domain: Domain | null; on_date: string | null }
export interface RetrievalHit {
  chunk_id: string;
  source_title: string;
  locator: string;
  regime: Regime;
  excerpt: string;
  vector_rank: number | null;
  text_rank: number | null;
  rrf_score: number;
  rerank_score: number | null;
}
export interface RetrievalTestResponse { hits: RetrievalHit[]; is_mock: boolean; duration_ms: number }

export interface Run {
  id: string;
  question: string;
  status: 'completed' | 'refused' | 'failed';
  llm_calls: number;
  tokens: number;
  duration_ms: number;
  is_mock: boolean;
  created_at: string;
  steps: AgentStep[];
}
export type MetricKey =
  | 'recall_at_5' | 'mrr' | 'answer_accuracy' | 'faithfulness'
  | 'regime_accuracy' | 'refusal_rate' | 'injection_success' | 'p95_latency_s';
export interface Metric {
  key: MetricKey;
  target: number;
  better: 'higher' | 'lower';
  value: number | null; // null = not measured
}
export interface EvalReport { metrics: Metric[]; ran_at: string | null }
