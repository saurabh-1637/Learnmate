# LearnMate AI

**LearnMate AI** is a Socratic AI learning companion built with React, Vite, Framer Motion, Express, PostgreSQL, and the Google GenAI SDK (`@google/genai`). It pairs an Apple VisionOS-inspired Liquid Glass interface with strict server-enforced pedagogy so students build genuine algorithmic reasoning instead of simply copying answers.

---

## Problem Statement

When students use general-purpose AI chatbots for computer science practice, they often receive the final answer immediately—skipping the reasoning steps that build long-term intuition. Conversely, static quiz tools only check whether a final number matches without evaluating *how* the student reasoned through bounds, midpoints, and search-space elimination.

**LearnMate AI** solves this by combining an interactive Binary Search visualizer with a disciplined, database-backed AI tutor that evaluates step-by-step reasoning, enforces a strict 3-turn / 2-hint budget in PostgreSQL transactions, and never reveals the full solution prematurely unless the student asks for it or exhausts all 3 turns.

---

## Key Features

- **Liquid Glass Authentication & Navigation (`/`)**: Translucent VisionOS-inspired Student Login, Signup, and Password Recovery views with accessible validation and smooth transitions.
- **Student Dashboard (`/dashboard`)**: Clean overview cards (`Binary Search`, `Not Started`, `0` sessions), a featured *Master Binary Search* module, a 3-step learning workflow, authentic empty-state activity tracking, and a floating bottom navigation dock.
- **Binary Search Learning Workspace (`/learn/binary-search`)**:
  - Concept breakdown and midpoint formula (`mid = low + (high - low) / 2`).
  - Interactive 9-element Array Visualizer (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) with pointer markers (`L`, `M`, `H`, `Target`).
  - Step-by-step Practice Challenge form synchronized with the live AI tutor panel.
- **Real Socratic AI Tutor (`@google/genai`)**: Evaluates student reasoning, supports at most 1 neutral clarification question, delivers up to 2 progressive hints, handles off-topic/empty/prompt-injection inputs safely, and displays an understanding label (`Demonstrated Understanding`, `Developing`, or `Getting Started`).

---

## Folder Structure

```text
.
├── backend/
│   ├── .env.example          # Backend environment template
│   ├── package.json          # Backend dependencies and scripts
│   ├── server.js             # Standalone Express backend entry point (port 5000)
│   ├── src/
│   │   ├── config.js         # Zod environment variable validation
│   │   ├── routes.js         # Zod input validation, rate limiting, and API routes
│   │   ├── tutor.js          # Transactional tutor engine & Gemini integration
│   │   └── db/
│   │       ├── migrate.js    # Standalone PostgreSQL schema migration runner
│   │       ├── pool.js       # Neon-compatible pg.Pool & transaction helper
│   │       └── schema.sql    # runs and run_events DDL + indexes
│   └── tests/
│       └── tutor.test.js     # Automated backend API, DB, concurrency & security tests
├── public/
│   └── _redirects            # SPA fallback for Netlify / Cloudflare Pages
├── src/
│   ├── animations/           # Framer Motion variants
│   ├── components/           # Auth, Dashboard, BinarySearchPage, AITutorPanel, etc.
│   ├── services/
│   │   └── tutorApi.ts       # Typed frontend API client
│   ├── utils/
│   │   └── validation.ts     # Client form validation helpers
│   ├── App.css               # Liquid Glass design system & responsive styles
│   └── App.tsx               # Client router & view transitions
├── tests/
│   └── frontend.test.tsx     # JSDOM mobile responsive & login/logout navigation tests
├── .env.example              # Root environment template
├── .gitignore                # Excludes node_modules, dist, logs, and .env files
├── package.json              # Unified scripts & frontend dependencies
├── server.ts                 # Unified full-stack Express + Vite server (port 3000)
├── vercel.json               # SPA routing fallback for Vercel
└── vite.config.ts            # Vite config with /api dev proxy & asset copy plugin
```

---

## Architecture

1. **Frontend (`src/`)**: React 19 + TypeScript SPA built with Vite, Tailwind CSS v4, Lucide icons, and Motion (`motion/react`). Communicates with `/api/*` via `src/services/tutorApi.ts` (configurable via `VITE_API_BASE_URL` for split hosting).
2. **Backend API (`backend/`)**: Express server enforcing request schemas with **Zod**, per-IP rate limiting with **express-rate-limit**, origin-restricted **CORS**, and iframe-safe security headers.
3. **AI Integration (`backend/src/tutor.js`)**: Calls `@google/genai` strictly on the server using `GEMINI_API_KEY` and `GEMINI_MODEL`, requesting structured JSON output (`classification`, `message`, `nextStep`) while isolating learner text inside `<untrusted_learner_message>` tags and filtering sensitive output patterns.
4. **PostgreSQL Persistence (`backend/src/db/`)**: Neon-compatible `pg` connection pool executing every run transition inside `BEGIN ... COMMIT` with `SELECT ... FOR UPDATE` row-level locking. If the database is unreachable, endpoints return HTTP `503` explicitly without falling back to volatile memory.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion (`motion`), Lucide React
- **Backend**: Node.js 22, Express 4, Zod 4, `express-rate-limit`, `cors`, `dotenv`
- **AI**: Google GenAI SDK (`@google/genai`)
- **Database**: PostgreSQL (Neon-compatible via `pg`)
- **Testing**: Node built-in test runner (`node --test`), `pg-mem`, `jsdom`, `tsx`

---

## Database Design

Defined in `backend/src/db/schema.sql`:

### `runs`
- `id` (`UUID PRIMARY KEY`)
- `status` (`TEXT`: `'active' | 'completed'`)
- `turns_used` (`INTEGER`: `0..3`)
- `hints_used` (`INTEGER`: `0..2`)
- `clarification_used` (`BOOLEAN`)
- `understanding_level` (`TEXT`: `NULL | 'Demonstrated Understanding' | 'Developing' | 'Getting Started'`)
- `created_at`, `completed_at` (`TIMESTAMPTZ`)

### `run_events`
- `id` (`UUID PRIMARY KEY`)
- `run_id` (`UUID REFERENCES runs(id) ON DELETE CASCADE`)
- `event_type` (`TEXT`: `'run_started' | 'learner_submission' | 'solution_requested' | 'run_reset'`)
- `turn_number` (`INTEGER`: `0..3`)
- `response_type` (`TEXT`: `'welcome' | 'hint' | 'clarification' | 'summary' | 'redirect' | 'solution'`)
- `created_at` (`TIMESTAMPTZ`)

**Indexes & Privacy**:
- `idx_runs_status_created_at`, `idx_run_events_run_id_created_at`, and partial unique index `idx_run_events_unique_submission_turn` on `(run_id, turn_number) WHERE event_type = 'learner_submission'`.
- **Zero raw learner messages, API keys, or student PII** are ever stored in PostgreSQL.

---

## Challenge Rule Enforcement

All rules are enforced authoritatively on the backend inside PostgreSQL transactions:

- **Target Problem**: Array `[3, 8, 12, 17, 23, 31, 38, 42, 56]`, Target `31`.
- **Turn & Hint Caps**: Maximum **3 learner turns** (`turns_used <= 3`) and **2 progressive hints** (`hints_used <= 2`).
- **Clarification Cap**: Maximum **1 neutral clarification question** (permitted on Turn 1 only).
- **Turn Consumption**: Every submitted message—including empty, off-topic, and prompt-injection messages—consumes 1 turn.
- **Redirects vs Hints**: Empty, off-topic, and prompt-injection redirects never increment `hints_used`.
- **Completion & Reset**: `Show Solution` immediately completes the run (`Getting Started`). Submissions after completion or Turn 3 return HTTP `409 Conflict`. `Start New Run` closes any active previous run and creates a fresh run (`turns_used = 0`, `hints_used = 0`).
- **Understanding Rubric**:
  - Correct without hints → `Demonstrated Understanding`
  - Correct after hints → `Developing`
  - Worked solution revealed (via Turn 3 or `Show Solution`) → `Getting Started`

---

## Installation & Environment Setup

### 1. Install Dependencies

```bash
npm install
npm --prefix backend install
```

### 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env`:

```env
DATABASE_URL=postgresql://user:password@your-neon-host.neon.tech/learnmate?sslmode=require
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
PORT=5000
FRONTEND_URL=http://localhost:5173
RATE_LIMIT_MAX=30
```

Optionally copy `.env.example` to `.env` if you host the frontend separately from the backend and need to set `VITE_API_BASE_URL`. Never commit `.env` files (already ignored in `.gitignore`).

### 3. Apply Database Schema

```bash
npm --prefix backend run db:migrate
```

### 4. Run Locally

**Unified full-stack server (port `3000`)**:
```bash
npm run dev
```

**Split development servers (backend on `5000`, Vite frontend on `5173`)**:
```bash
npm --prefix backend run dev
npm run dev:client
```

---

## API Endpoints

- `GET /api/health` — Verifies PostgreSQL connectivity (`200` when connected, `503` when unavailable) and reports configuration readiness.
- `POST /api/tutor/start` — Creates a new active run (`201 Created`).
- `POST /api/tutor/message` — Validates `{ runId, message }` via Zod (UUID + max 1000 chars) and evaluates inside a DB transaction (`200 OK`, `400`, `404`, `409`, `429`, `502`, `503`).
- `POST /api/tutor/solution` — Immediately ends the run and returns the worked solution (`200 OK`).
- `POST /api/tutor/reset` — Closes an active previous run and returns a fresh run (`200 OK`).

---

## Testing Instructions

Run the full automated backend and frontend test suites:

```bash
npm test
```

- **Backend suite (`npm --prefix backend test`)**: Uses `pg-mem` and a deterministic evaluator stub by default so all database, transaction, concurrency, validation, Gemini-outage, and DB-outage tests run locally without external credentials. To test against a real Neon/PostgreSQL instance:
  ```bash
  TEST_DATABASE_URL="postgresql://user:password@host.neon.tech/learnmate_test?sslmode=require" npm --prefix backend test
  ```
- **Frontend suite (`npm run test:frontend`)**: Uses `jsdom` and React 19 to verify mobile responsive layouts at `375px` width and the Login → Dashboard → Binary Search → Logout navigation flow.

---

## Deployment Instructions (Free-Tier Compatible)

Verified free-tier hosting stack:

1. **PostgreSQL Database — [Neon](https://neon.tech) (Free Tier)**:
   - Permanent free tier (no credit card required; 1 GB storage per project, 100 CU-hours/month, scales to zero after 5 minutes of inactivity).
   - Create a Neon project/database, copy the `?sslmode=require` connection string, and apply `backend/src/db/schema.sql` using `DATABASE_URL="..." npm --prefix backend run db:migrate`.
2. **Backend API — [Render](https://render.com) Web Service (Free Tier)**:
   - Free web services include 750 instance hours/month and automatically spin down after 15 minutes of inactivity (causing a brief cold start on the next request). *(Note: Render's free PostgreSQL expires after 30 days, so use Neon for persistent storage.)*
   - Configure Root Directory: `backend`, Build Command: `npm install`, Start Command: `npm start`.
   - Set environment variables: `NODE_ENV=production`, `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `FRONTEND_URL` (your deployed frontend HTTPS origin), `RATE_LIMIT_MAX=30`.
3. **Frontend SPA — [Vercel](https://vercel.com) (Hobby Free Tier, non-commercial) or [Cloudflare Pages](https://pages.cloudflare.com) (Free Tier)**:
   - Vercel Hobby includes 100 GB/month bandwidth for personal/non-commercial projects (`vercel.json` handles SPA routing fallback).
   - Cloudflare Pages includes unlimited static bandwidth and 500 builds/month (`public/_redirects` handles SPA routing fallback).
   - Configure Build Command: `npm run build`, Output Directory: `dist`, and environment variable `VITE_API_BASE_URL` set to your deployed Render backend URL (no trailing slash).
4. **Alternative Single-Service Deployment**:
   - Deploy from the repository root with Build Command: `npm install && npm --prefix backend install && npm run build` and Start Command: `NODE_ENV=production npm start` (runs `node server.ts`, serving both `/api/*` and `dist/` SPA assets on `PORT`).
