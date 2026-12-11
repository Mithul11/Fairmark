# Fairmark frontend

React 18, TypeScript, Vite and Tailwind.

## Run it

```powershell
npm install
Copy-Item .env.example .env
npm run dev      # http://127.0.0.1:5173
npm run build    # typecheck and bundle
```

With `VITE_USE_MOCKS=true` the app runs on labelled sample data and needs no backend. With `false`, the dev server sends `/api` to `http://127.0.0.1:8000`. Restart the dev server after changing `.env`.

## API contract

Types: `src/types/index.ts`. Calls: `src/lib/api.ts`. Every path starts with `/api/v1`. Every request except register, login and refresh sends `Authorization: Bearer <access_token>`.

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/auth/register` | `RegisterRequest` | `TokenPair` |
| POST | `/auth/login` | `LoginRequest` | `TokenPair` |
| POST | `/auth/refresh` | `{refresh_token}` | `TokenPair` |
| GET | `/auth/me` | | `User` |
| GET | `/conversations` | | `Conversation[]` |
| GET | `/conversations/{id}` | | `ConversationDetail` |
| POST | `/chat/stream` | `ChatRequest` | SSE, see below |
| GET | `/cases` | | `CaseSummary[]` |
| POST | `/cases` | `CaseCreate` | `CaseDetail` |
| GET | `/cases/{id}` | | `CaseDetail` |
| PATCH | `/cases/{id}` | `{status}` | `CaseDetail` |
| PATCH | `/cases/{id}/steps/{step_id}` | `{done}` | `CaseDetail` |
| POST | `/cases/{id}/drafts` | | `Draft` |
| PUT | `/drafts/{id}` | `{body}` | `Draft` |
| GET | `/documents` | | `DocumentAnalysis[]` |
| POST | `/documents` | multipart `file` | `DocumentAnalysis` |
| GET | `/admin/sources` | | `KnowledgeSource[]` |
| POST | `/admin/sources/{id}/ingest` | | `KnowledgeSource` |
| POST | `/admin/retrieval-test` | `RetrievalTestRequest` | `RetrievalTestResponse` |
| GET | `/admin/eval` | | `EvalReport` |
| GET | `/admin/runs` | | `Run[]` |
| GET | `/admin/runs/{id}` | | `Run` |

Errors are `{"error": {"code", "message", "request_id", "details"}}`. A 401 makes the client refresh once and retry. A 401 from `/auth/refresh` signs the user out; any other failure there keeps the session.

## SSE events

Each frame is `event: <name>`, then `data: <JSON>`, then a blank line.

| Event | Data | Notes |
|---|---|---|
| `step` | `AgentStep` | Sent when a step starts and again when it ends. Steps are matched by `agent`, so a repeat updates the same row. |
| `token` | `{text}` | Appended to the answer. Use `[1]` style markers for sources. |
| `citation` | `Citation` | `marker` matches the number in the text. |
| `done` | `ChatDone` | Last event on success. |
| `error` | `{code, message, request_id}` | Last event on failure. |

A stream that ends without `done` or `error` counts as interrupted, and one that sends nothing for 30 seconds counts as timed out. Send a heartbeat (a comment line such as `: ping`, then a blank line) during slow steps. An unfinished answer stays on the page, marked as not checked.

## The backend must also

- Mask PAN, Aadhaar, card and account numbers. `src/lib/mask.ts` is only a first line of defence.
- Check the admin role on every `/admin` route. The client only hides the pages.
- Check file size (10 MB) and type on upload.
