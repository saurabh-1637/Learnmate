# LearnMate AI

LearnMate AI is an AI Learning Companion built with React, Vite, Framer Motion, Tailwind CSS, Express, the Google GenAI SDK (`@google/genai`), and PostgreSQL (Neon-compatible).

It guides learners step by step through a Binary Search challenge on the sorted array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` (target `31`) using Socratic coaching, strict server-enforced turn/hint limits, and transactional PostgreSQL persistence.

---

## Architecture Overview

- **Frontend (`src/`)**: React + Vite + TypeScript SPA featuring Apple VisionOS-inspired Liquid Glass surfaces across Student Login/Signup (`/`), Student Dashboard (`/dashboard`), and the Binary Search Learning Interface (`/learn/binary-search`).
- **Backend API (`backend/`)**: Express server exposing `/api/health` and `/api/tutor/*` endpoints, enforcing challenge rules in PostgreSQL transactions, validating payloads with Zod, limiting request rates, and calling Gemini strictly on the server.
- **Unified Dev/Preview Server (`server.ts`)**: Runs Express on port `3000` with Vite middleware in development (or serves `dist/` in production) and mounts the exact same `createTutorRouter()` from `backend/src/routes.js`.
- **Database (PostgreSQL / Neon)**: Stores authoritative challenge run state (`runs`) and structured audit events (`run_events`) using UUID identifiers and parameterized SQL queries.

---

## Database Schema

Schema definitions live in `backend/src/db/schema.sql` and are applied automatically on first database transaction or explicitly via `npm --prefix backend run db:migrate`.

### `runs`

| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | Primary key |
| `status` | `TEXT` | `'active'` or `'completed'` |
| `turns_used` | `INTEGER` | `0..3` |
| `hints_used` | `INTEGER` | `0..2` |
| `clarification_used` | `BOOLEAN` | Tracks whether the single neutral clarification has been used |
| `understanding_level` | `TEXT` | `NULL`, `'Demonstrated Understanding'`, `'Developing'`, or `'Getting Started'` |
| `created_at` | `TIMESTAMPTZ` | Default `NOW()` |
| `completed_at` | `TIMESTAMPTZ` | `NULL` until completed |

### `run_events`

| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | Primary key |
| `run_id` | `UUID` | Foreign key → `runs(id) ON DELETE CASCADE` |
| `event_type` | `TEXT` | `'run_started'`, `'learner_submission'`, `'solution_requested'`, `'run_reset'` |
| `turn_number` | `INTEGER` | `0..3` |
| `response_type` | `TEXT` | `'welcome'`, `'hint'`, `'clarification'`, `'summary'`, `'redirect'`, `'solution'` |
| `created_at` | `TIMESTAMPTZ` | Default `NOW()` |

**Indexes & Constraints**:
- `idx_runs_status_created_at` on `runs (status, created_at DESC)`
- `idx_run_events_run_id_created_at` on `run_events (run_id, created_at ASC)`
- `idx_run_events_unique_submission_turn` unique partial index on `run_events (run_id, turn_number) WHERE event_type = 'learner_submission'` to prevent duplicate turn writes under concurrency.

**Privacy & Data Minimization**:
- Raw learner messages are **never** stored in PostgreSQL.
- API keys, secrets, student credentials, and personal information are **never** stored in the database.
- No synthetic or fake progress history is generated.

---

## Environment Variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | — | PostgreSQL / Neon connection string (e.g., `postgresql://user:password@host.neon.tech/learnmate?sslmode=require`) |
| `DB_SSL` | Optional | Auto | Automatically enabled for `neon.tech` or `sslmode=require`; set `true` or `false` to override |
| `GEMINI_API_KEY` | Yes | — | Server-side Google Gemini API key |
| `GEMINI_MODEL` | Yes | `gemini-4-hydrogen` | Supported Gemini model identifier |
| `PORT` | Optional | `5000` | Standalone backend server port |
| `FRONTEND_URL` | Optional | `http://localhost:5173` | Allowed CORS origin for the standalone backend |
| `RATE_LIMIT_MAX` | Optional | `30` | Max requests per minute per IP on `/api/tutor/*` |

### Root / Frontend (`.env` optional)

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Optional API origin override when hosting frontend and backend separately (leave unset when using Vite proxy or unified `server.ts`) |

---

## Local Setup & Running

### 1. Install Dependencies

```bash
npm install
npm --prefix backend install
```

### 2. Configure PostgreSQL (Neon) & Apply Schema

1. Create a free-tier PostgreSQL database on [Neon](https://neon.tech) and copy the pooled or direct connection string (`?sslmode=require`).
2. Create `backend/.env` from `backend/.env.example` and fill in `DATABASE_URL`, `GEMINI_API_KEY`, and `GEMINI_MODEL`.
3. Run the migration script to verify connectivity and create `runs` and `run_events`:

```bash
npm --prefix backend run db:migrate
```

### 3. Start the Application

#### Option A: Standalone Backend + Vite Frontend (Local Development)

Terminal 1 (Backend on port `5000`):
```bash
npm --prefix backend run dev
```

Terminal 2 (Frontend on port `5173`, proxying `/api` to `http://localhost:5000`):
```bash
npm run dev:client
```

#### Option B: Unified Full-Stack Server (Port `3000`)

```bash
npm run dev
```

Production build & start:
```bash
npm run build
npm start
```

---

## API Documentation

### `GET /api/health`
Checks PostgreSQL connectivity (`SELECT 1`) and reports server configuration readiness without exposing secret values.
- **200 OK**: `{ status: "ok", service: "learnmate-ai-tutor-backend", database: "connected", apiKeyConfigured: true, modelConfigured: true }`
- **503 Service Unavailable**: `{ status: "degraded", database: "unavailable", ... }` when the database cannot be reached.

### `POST /api/tutor/start`
Creates a new active run in PostgreSQL (`turns_used = 0`, `hints_used = 0`) and records a `run_started` event.
- **201 Created**:
  ```json
  {
    "runId": "uuid",
    "type": "welcome",
    "message": "Hi! I'm your learning tutor...",
    "turn": 0,
    "hintsUsed": 0,
    "isComplete": false,
    "understanding": null,
    "nextStep": null
  }
  ```
- **503**: Database unavailable.

### `POST /api/tutor/message`
Evaluates a learner message inside a PostgreSQL transaction using `SELECT ... FOR UPDATE`.
- **Request Body** (validated with Zod):
  ```json
  {
    "runId": "uuid",
    "message": "string (max 1000 characters)"
  }
  ```
- **200 OK**: Returns authoritative `{ runId, type, message, turn, hintsUsed, isComplete, understanding, nextStep }` where `type` is `'hint' | 'clarification' | 'summary' | 'redirect' | 'solution'`.
- **400 Bad Request**: Invalid JSON, non-UUID `runId`, non-string `message`, or message exceeding 1000 characters.
- **404 Not Found**: `runId` does not exist.
- **409 Conflict**: Run is already completed or has reached 3 turns.
- **429 Too Many Requests**: Rate limit exceeded.
- **503 Service Unavailable**: Database or Gemini configuration unavailable.

### `POST /api/tutor/solution`
Immediately reveals the full Binary Search worked solution, sets `understanding_level = 'Getting Started'`, and closes the run (`status = 'completed'`).
- **Request Body**: `{ "runId": "uuid" }`
- **200 OK**: `{ runId, type: "solution", message, turn, hintsUsed, isComplete: true, understanding: "Getting Started", nextStep }`
- **400 / 404 / 409 / 429 / 503**: Same error semantics as `/api/tutor/message`.

### `POST /api/tutor/reset`
Marks an active previous run (if supplied and active) as completed with a `run_reset` event and starts a fresh active run (`turns_used = 0`, `hints_used = 0`).
- **Request Body**: `{ "runId": "uuid (optional)" }`
- **200 OK**: Fresh run welcome payload with a new `runId`.

---

## Security & Challenge State Decisions

1. **Database-Authoritative Transactions**: Every state transition runs inside `BEGIN ... COMMIT` with row-level locking (`SELECT ... FOR UPDATE`) and a partial unique index on `(run_id, turn_number)` for learner submissions so concurrent requests cannot corrupt turn or hint counters.
2. **No Silent Fallback**: If PostgreSQL is misconfigured or unreachable, endpoints fail explicitly with HTTP `503` instead of falling back to volatile in-memory state.
3. **Rule Enforcement Independent of Gemini**:
   - Maximum **3 turns** and **2 hints** per run.
   - Maximum **1 neutral clarification** question (Turn 1 only).
   - Every submitted message—including empty, off-topic, and prompt-injection attempts—consumes 1 turn.
   - Redirects never increment `hints_used`.
   - `Show Solution` ends the run immediately; subsequent submissions return `409 Conflict`.
4. **Input & Transport Hardening**:
   - Zod schemas enforce UUID format, body types, and the 1000-character message cap (`32kb` JSON payload limit).
   - `express-rate-limit` throttles `/api/tutor/*`.
   - CORS is restricted to configured `FRONTEND_URL` (and `APP_URL` when set).
   - Untrusted learner text is isolated inside `<untrusted_learner_message>` delimiters and filtered for prompt-injection patterns and sensitive output leaks.
   - Error responses omit stack traces, internal SQL errors, and API credentials.

---

## Testing

Automated backend tests live in `backend/tests/tutor.test.js` and use Node's built-in test runner (`node --test`).

### Run Automated Tests (In-Process PostgreSQL Emulation)

```bash
npm --prefix backend test
```

By default, if `TEST_DATABASE_URL` is not set, the test suite runs against `pg-mem` (an in-memory PostgreSQL engine) and a deterministic evaluator stub so all 12 challenge, concurrency, validation, and database-outage scenarios execute without external dependencies.

### Run Against a Real PostgreSQL / Neon Test Database

```bash
TEST_DATABASE_URL="postgresql://user:password@your-neon-host.neon.tech/learnmate_test?sslmode=require" npm --prefix backend test
```
