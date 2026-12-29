# BriefReady

**BriefReady** turns vague or incomplete client project requests into structured, evidence-backed, editable project briefs before development begins.

> Core principle: **Never present an assumption or later user clarification as a confirmed client requirement.**

## Key Architecture & Invariants

1. **Deterministic Evidence Validation (`src/lib/evidence.ts`)**
   - The LLM proposes findings and candidate quotes.
   - Our application independently verifies every `confirmed` and `unclear` quote against the untouched `originalRequest` string and records exact character spans (`start`, `end`, `exactText`).
   - Any proposed quote that does not occur in the original message (including ellipsis-stitched quotes) is rejected from verified findings and surfaced transparently in a **Blocked unverified AI findings** notice.
   - `missing` items never invent quotes.

2. **Explicit Four-Way Provenance (`src/lib/schema.ts`, `src/lib/brief.ts`)**
   - `original_confirmed` — **Original-source confirmed** (exact quote verified in the client message)
   - `original_unclear` — **Original-source unclear** (vague wording verified in the client message)
   - `user_clarification` — **User clarification** (answered later by the user — never rewritten into the original client request)
   - `unresolved` — **Still unresolved** (marked `To be confirmed`)

3. **Three-Stage Editorial Workflow**
   - **Step 1 — Request Input**: Paste the original client message verbatim (or load/preview built-in sample fixtures).
   - **Step 2 — Requirement Analysis**: Sticky **Live Evidence Rail** alongside Confirmed / Unclear / Missing columns. Hover or click any verified finding to highlight its exact span inside the unchanged original text.
   - **Step 3 — Generated Project Brief**: Editable project overview, provenance-separated deliverables checklist, risk-prioritized client questions (`high` / `medium` / `low` with rationale), deterministic local clarification answers, optional AI re-analysis, and one-click Markdown / client-question copy.

## Tech Stack

- **Frontend / Backend**: Next.js 15 (App Router) + Next.js API routes
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4 (minimal editorial light theme with `Newsreader`, `IBM Plex Sans`, and `IBM Plex Mono`)
- **Validation**: Zod
- **AI Provider**: OpenAI API behind an extensible provider abstraction (`src/lib/ai/`)
- **Testing**: Vitest

## One-Click Windows Executable

Double-click `BriefReady.exe` in the project root to start both the frontend and backend API routes together:
- Automatically creates `.env.local` from `.env.example` if missing
- Installs `node_modules` or builds `.next` automatically when missing
- Starts the production server on `http://localhost:3000` (or next free port `3001–3020`)
- Waits until `/api/health` is ready, then opens your default browser
- Closing the window or pressing `Ctrl+C` cleanly stops the server process tree

Optional flags:
- `BriefReady.exe --rebuild` — force a fresh `npm run build` before starting
- `BriefReady.exe --dev` — start in `next dev` mode instead of production mode

Source code for the launcher is at `launcher/BriefReadyLauncher.cs`.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables (copy `.env.example` to `.env.local`):
   ```bash
   cp .env.example .env.local
   ```
   Set your OpenAI key in `.env.local`:
   ```env
   AI_PROVIDER=openai
   OPENAI_API_KEY=sk-...
   OPENAI_MODEL=gpt-4o-mini
   ```
   *(If no API key is configured, the app still runs cleanly and lets you inspect the full workflow using clearly badged offline sample fixtures. Live analysis requires a valid `OPENAI_API_KEY`.)*

3. Run locally:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. Verify tests, types, and production build:
   ```bash
   npm test
   npm run typecheck
   npm run build
   ```

## Competition Disclosures (Round 2)

- **AI APIs & Models**: OpenAI Chat Completions API (default `gpt-4o-mini`, configurable via `OPENAI_MODEL`), temperature `0.1`, JSON output mode validated with Zod and deterministic substring verification.
- **Open-Source Libraries**: `next`, `react`, `react-dom`, `zod`, `openai`, `lucide-react`, `tailwindcss`, `@tailwindcss/postcss`, `typescript`, `vitest`.
- **Fonts**: `Newsreader`, `IBM Plex Sans`, `IBM Plex Mono` via `next/font/google`.
- **Privacy & Security**: Client requests are never stored in a database or logged by the server. API keys stay server-side in `.env.local`. Original requests are treated as untrusted input data in the prompt.
- **Human Oversight**: BriefReady generates an editable draft only — it never auto-sends messages or decides project scope. Missing items explicitly prompt the user to ask rather than assuming scope.
- **AI Assistance Disclosure**: Project scaffolding, TypeScript modules, UI components, and tests were authored collaboratively with AI coding assistance and verified locally via unit tests, TypeScript checks, and production build.

## Known Limitations (MVP)

- No persistent database / saved history (all session state lives in memory in the browser).
- Single-turn client message analysis; multi-message email thread ingestion is out of scope for Round 2.
- Deterministic validator verifies *verbatim presence* of a quote, not semantic entailment (a human reviewer should still confirm that a verified quote supports the summary label).
- Live OpenAI calls require a configured `OPENAI_API_KEY`.
