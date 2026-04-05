# CVCraft — Full Technical Specification

> **Stack:** Next.js 16 (App Router, Turbopack, React 19.2) · Supabase (Auth + Postgres + Storage) · Upstash Redis · Vercel AI SDK v6 (`@ai-sdk/google`) + Gemini (`gemini-3-1-pro` / `gemini-3-1-flash`) · Tectonic (LaTeX → PDF) · Vercel · SSE streaming  
> **Version:** 1.0 · Freemium (no payments integration yet)

---

## Table of Contents

1. [Architecture overview](#1-architecture-overview)
2. [Repository structure](#2-repository-structure)
3. [Environment variables](#3-environment-variables)
4. [Database schema](#4-database-schema)
5. [Authentication](#5-authentication)
6. [Frontend — pages and components](#6-frontend--pages-and-components)
7. [Backend — API routes](#7-backend--api-routes)
8. [AI agent — full pipeline](#8-ai-agent--full-pipeline)
9. [Session state (Upstash Redis)](#9-session-state-upstash-redis)
10. [SSE streaming](#10-sse-streaming)
11. [PDF generation pipeline](#11-pdf-generation-pipeline)
12. [File storage (Supabase Storage)](#12-file-storage-supabase-storage)
13. [Freemium credit system](#13-freemium-credit-system)
14. [LLM routing — Gemini Pro vs Gemini Flash](#14-llm-routing--gemini-pro-vs-gemini-flash)
15. [Data flow — end to end](#15-data-flow--end-to-end)
16. [Error handling](#16-error-handling)
17. [Vercel deployment config](#17-vercel-deployment-config)
18. [Build order and milestones](#18-build-order-and-milestones)

---

## 1. Architecture Overview

```
Browser (Next.js 16 App Router, React 19.2, Turbopack)
        │
        │  HTTPS / SSE
        ▼
Vercel Edge / Node runtime
  ├── /app                  Next.js pages + layouts
  ├── /app/api              API routes (Node runtime, NOT edge)
  │     ├── /auth           Supabase Auth callbacks
  │     ├── /agent          Agent state machine endpoints
  │     ├── /generate       PDF compilation endpoint
  │     └── /stream         SSE endpoint
  │
  ├── Supabase
  │     ├── Auth            Google OAuth, JWT, RLS
  │     ├── Postgres        All persistent data
  │     └── Storage         Uploaded JD files + generated PDFs
  │
  ├── Upstash Redis         Live session state during agent run
  │
  ├── Vercel AI SDK v6 (ai@6.x, @ai-sdk/google)
  │     ├── gemini-3-1-pro   → JD parsing, CV rewriting, cover letter, company research
  │     └── gemini-3-1-flash → gap analysis, LaTeX fill, extractions, status checks
  │
  └── Tectonic (Docker)     LaTeX → PDF (Vercel serverless function, 60s timeout)
```

### Key architectural decisions

| Decision | Choice | Why |
|---|---|---|
| Monorepo | Next.js only | No separate backend process to manage or deploy |
| Auth | Supabase Auth | Google OAuth in 10 lines, RLS handles data isolation |
| Session state | Upstash Redis | Serverless-compatible, TTL built-in, fast reads |
| Streaming | SSE | Simpler than WebSockets for one-way server→client flow |
| PDF | Tectonic in serverless function | No server to maintain, cold start acceptable for this use case |
| LLM | Vercel AI SDK v6 + Gemini only | Single SDK surface; `gemini-3-1-pro` for quality-sensitive prose; `gemini-3-1-flash` for structured extraction; `generateObject()` eliminates manual JSON parsing |
| Bundler | Turbopack (Next.js 16 default) | Stable since Oct 2025; 5-10x faster Fast Refresh, 2-5x faster CI builds vs Webpack |

---

## 2. Repository Structure

```
cvcraft/
├── app/
│   ├── layout.tsx                      Root layout, font loading, Supabase provider
│   ├── page.tsx                        Landing page
│   ├── (auth)/
│   │   ├── login/page.tsx              Google sign-in page
│   │   └── callback/route.ts           Supabase OAuth callback handler
│   ├── (app)/
│   │   ├── layout.tsx                  Authenticated shell (sidebar, nav)
│   │   ├── onboarding/page.tsx         Profile form (first-time users)
│   │   ├── dashboard/page.tsx          Past applications list
│   │   ├── new/page.tsx                Start new application (JD upload)
│   │   └── session/[id]/
│   │       ├── page.tsx                Main agent session page
│   │       ├── brief/page.tsx          Intelligence brief view
│   │       ├── negotiate/page.tsx      CV negotiation loop
│   │       ├── coverletter/page.tsx    Cover letter flow
│   │       └── done/page.tsx           Download page
│   └── api/
│       ├── auth/callback/route.ts      Supabase callback (GET)
│       ├── agent/
│       │   ├── start/route.ts          POST — create session, kick off phase 1
│       │   ├── confirm-brief/route.ts  POST — user confirms brief
│       │   ├── set-tone/route.ts       POST — tone selection
│       │   ├── propose/route.ts        POST — generate next proposal
│       │   ├── respond/route.ts        POST — accept / reject / override
│       │   ├── cl-gate/route.ts        POST — cover letter yes/no
│       │   ├── cl-interview/route.ts   POST — generate + submit CL questions
│       │   ├── cl-draft/route.ts       POST — generate CL draft
│       │   ├── cl-respond/route.ts     POST — approve or revise CL
│       │   └── status/route.ts         GET  — poll session state
│       ├── generate/route.ts           POST — LaTeX fill + PDF compile
│       └── stream/[sessionId]/route.ts GET  — SSE endpoint
├── components/
│   ├── ui/                             shadcn/ui base components
│   ├── agent/
│   │   ├── ProposalCard.tsx            The core diff UI component
│   │   ├── BriefPanel.tsx              Intelligence brief display
│   │   ├── ToneSelector.tsx            Tone picker
│   │   ├── NegotiationSummary.tsx      Pre-generation summary
│   │   ├── CLInterviewChat.tsx         Cover letter Q&A chat UI
│   │   ├── CLDraftView.tsx             Cover letter draft + approve
│   │   └── StreamStatus.tsx            SSE connection + progress indicator
│   ├── forms/
│   │   ├── OnboardingForm.tsx          Multi-step profile form
│   │   └── JDUploadForm.tsx            JD text/file input
│   └── layout/
│       ├── Sidebar.tsx
│       └── TopNav.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts                   Browser client
│   │   ├── server.ts                   Server client (cookies)
│   │   └── middleware.ts               Auth middleware
│   ├── redis/
│   │   └── client.ts                   Upstash Redis client
│   ├── ai/
│   │   ├── gemini.ts                   Google provider; exports geminiPro + geminiFlash
│   │   ├── agents.ts                   ToolLoopAgent factory functions
│   │   └── tools.ts                    Tool definitions via tool() + Zod schemas
│   ├── agent/
│   │   ├── session.ts                  Session read/write helpers
│   │   ├── jd-parser.ts                Phase 1a: JD extraction (gemini-3-1-pro + generateObject)
│   │   ├── researcher.ts               Phase 1b: company research (gemini-3-1-pro + ToolLoopAgent)
│   │   ├── gap-analyser.ts             Phase 1c: gap analysis (gemini-3-1-flash + generateObject)
│   │   ├── proposer.ts                 Phase 2: section rewriter (gemini-3-1-pro + generateObject)
│   │   ├── cl-interviewer.ts           Phase 3a: CL question generator (gemini-3-1-pro + generateObject)
│   │   ├── cl-writer.ts                Phase 3b: CL drafter (gemini-3-1-pro + generateObject)
│   │   └── state-machine.ts            State transitions + validation
│   ├── pdf/
│   │   ├── latex-filler.ts             Template population (gemini-3-1-flash + generateText)
│   │   └── compiler.ts                 Tectonic invocation
│   ├── storage/
│   │   └── uploads.ts                  Supabase Storage helpers
│   └── credits/
│       └── index.ts                    Credit check + decrement
├── templates/
│   ├── faangpath-formal.tex
│   ├── faangpath-conversational.tex
│   └── faangpath-technical.tex
├── middleware.ts                        Route protection
├── supabase/
│   └── migrations/                     SQL migration files
├── .env.local
└── vercel.json
```

---

## 3. Environment Variables

```bash
# .env.local

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...        # server-only, never expose to client

# Upstash Redis
UPSTASH_REDIS_REST_URL=https://xxxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=AX...

# Google Gemini (Vercel AI SDK v6)
GOOGLE_GENERATIVE_AI_API_KEY=AIza...      # get from aistudio.google.com

# App
NEXT_PUBLIC_APP_URL=https://cvcraft.app  # or http://localhost:3000 locally
```

---

## 4. Database Schema

All tables in Supabase Postgres. Row Level Security (RLS) enabled on every table.

### 4.1 `profiles`

Populated during onboarding. One row per user.

```sql
create table profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),

  -- Basic info
  full_name       text not null,
  email           text not null,
  phone           text,
  location        text,
  linkedin_url    text,
  github_url      text,
  portfolio_url   text,
  -- CV sections (stored as JSONB for flexibility)
  education       jsonb default '[]',
  experience      jsonb default '[]',
  skills          jsonb default '[]',
  languages       jsonb default '[]',
  projects        jsonb default '[]',
  publications    jsonb default '[]',
  conferences     jsonb default '[]',
  certifications  jsonb default '[]',
  extras          jsonb default '[]',

  -- Cover letter source material
  life_story      jsonb default '{}',
  -- shape: { origin: string, motivation: string, turning_points: string[],
  --          values: string[], proudest_moment: string, working_style: string }

  -- Freemium
  generation_credits integer default 3,
  credits_reset_at   timestamptz default (now() + interval '1 month')
);

-- RLS
alter table profiles enable row level security;
create policy "Users can read own profile"
  on profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);
```

### 4.2 `applications`

One row per job application attempt.

```sql
create table applications (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),
  user_id         uuid not null references profiles(id) on delete cascade,

  -- Job info
  job_title       text,
  company_name    text,
  job_description text,           -- raw JD text
  jd_file_path    text,           -- Supabase Storage path if uploaded as file

  -- Agent outputs (stored after each phase completes)
  jd_parsed       jsonb,          -- output of JD parser
  company_data    jsonb,          -- output of researcher
  gap_analysis    jsonb,          -- output of gap analyser
  agreed_changes  jsonb,          -- final agreed CV changes list
  tone            text,           -- 'formal' | 'conversational' | 'technical'
  cv_language     text,           -- language for CV output (user-selected on /new, e.g. 'English', 'French')
  cl_language     text,           -- language for cover letter (may differ from cv_language)

  -- Generated outputs
  cv_pdf_path     text,           -- Supabase Storage path
  cl_pdf_path     text,
  cv_latex        text,           -- raw .tex for debugging
  cl_text         text,           -- final approved cover letter text

  -- State
  status          text default 'created',
  -- 'created' | 'briefing' | 'negotiating' | 'generating' | 'done' | 'error'
  error_message   text,
  credit_used     boolean default false
);

alter table applications enable row level security;
create policy "Users can CRUD own applications"
  on applications for all using (auth.uid() = user_id);

-- Index for dashboard listing
create index on applications(user_id, created_at desc);

-- Index to support scheduled cleanup by age
create index on applications(created_at);
```

**Application TTL — 24-hour auto-delete:**

Application rows (and their child proposals, via `ON DELETE CASCADE`) are deleted 24 hours after creation by a scheduled Supabase pg_cron job:

```sql
-- Enable pg_cron (run once in Supabase SQL editor)
create extension if not exists pg_cron;

-- Schedule: delete applications older than 24 hours, every hour
select cron.schedule(
  'delete-old-applications',
  '0 * * * *',
  $$
    delete from applications
    where created_at < now() - interval '24 hours';
  $$
);
```

Proposals are deleted automatically — the `application_id` foreign key has `ON DELETE CASCADE` (see §4.3). No separate cleanup job is needed for proposals.

```sql
```

### 4.3 `proposals`

Each proposal card generated during negotiation. Deleted automatically when the parent application is deleted (24h TTL — see §4.2).

```sql
create table proposals (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz default now(),
  application_id  uuid not null references applications(id) on delete cascade,  -- cascades on 24h cleanup
  user_id         uuid not null references profiles(id) on delete cascade,

  section_name    text not null,   -- 'summary' | 'experience' | 'skills' | 'projects'
  before_text     text not null,
  after_text      text not null,
  reasoning       text not null,
  impact          text not null,   -- 'CRITICAL' | 'RECOMMENDED' | 'POLISH'
  keywords_added  text[],

  -- User response
  status          text,            -- 'pending' | 'accepted' | 'rejected' | 'overridden'
  override_text   text,            -- what the user typed if they overrode
  final_text      text             -- what actually goes into the CV
);

alter table proposals enable row level security;
create policy "Users can CRUD own proposals"
  on proposals for all using (auth.uid() = user_id);
```

### 4.4 RLS summary

Every table has `auth.uid() = user_id` (or `id` for profiles). Even if the API has a bug, the database will not return another user's data. The service role key (used server-side only) bypasses RLS — never expose it to the browser.

---

## 5. Authentication

### 5.1 Setup

```typescript
// lib/supabase/client.ts  — browser
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// lib/supabase/server.ts  — server components and API routes
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createServerSupabaseClient() {
  const cookieStore = await cookies() // Next.js 16: cookies() is async — must await
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => cookieStore.get(n)?.value } }
  )
}
```

### 5.2 Google OAuth flow

```
1. User clicks "Sign in with Google"
2. Browser → POST /api/auth/callback → Supabase initiates OAuth
3. Google → user consents → redirects to /auth/callback?code=xxx
4. /app/(auth)/callback/route.ts exchanges code for session
5. Supabase sets httpOnly JWT cookie
6. Redirect → /onboarding (first time) or /dashboard (returning)
```

```typescript
// app/api/auth/callback/route.ts
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = createServerSupabaseClient()
    await supabase.auth.exchangeCodeForSession(code)

    // Check if profile exists
    const { data: { user } } = await supabase.auth.getUser()
    const { data: profile } = await supabase
      .from('profiles').select('id').eq('id', user!.id).single()

    if (!profile) {
      return NextResponse.redirect(`${origin}/onboarding`)
    }
  }

  return NextResponse.redirect(`${origin}/dashboard`)
}
```

### 5.3 Route protection middleware

```typescript
// middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const response = NextResponse.next()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => request.cookies.get(n)?.value,
                 set: (n, v, o) => response.cookies.set(n, v, o) } }
  )

  const { data: { session } } = await supabase.auth.getSession()
  const isProtected = request.nextUrl.pathname.startsWith('/dashboard')
    || request.nextUrl.pathname.startsWith('/session')
    || request.nextUrl.pathname.startsWith('/new')
    || request.nextUrl.pathname.startsWith('/onboarding')

  if (isProtected && !session) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth).*)']
}
```

> **Next.js 16:** CVCraft middleware runs on the Edge runtime — no changes needed. If Node.js runtime is required in future, rename the export to `proxy` (the `middleware` export name is deprecated for the Node runtime in Next.js 16). The `cookies()` async change does not affect Edge middleware.

---

## 6. Frontend — Pages and Components

### 6.1 Page map

| Route | Purpose | Auth |
|---|---|---|
| `/` | Landing page | Public |
| `/login` | Google sign-in | Public |
| `/onboarding` | Multi-step profile form | Required |
| `/dashboard` | Past applications grid | Required |
| `/new` | JD upload + output language selection (CV language, cover letter language) | Required |
| `/session/[id]` | Redirects to current phase | Required |
| `/session/[id]/brief` | Intelligence brief | Required |
| `/session/[id]/negotiate` | CV negotiation loop | Required |
| `/session/[id]/coverletter` | Cover letter flow | Required |
| `/session/[id]/done` | Download page | Required |

### 6.2 Onboarding form

Multi-step form that populates the `profiles` table. Steps:

```
Step 1: Basic info        (name, email, phone, location, links)
Step 2: Education         (degree, institution, year, grade — repeatable)
Step 3: Experience        (title, company, dates, bullets — repeatable)
Step 4: Skills            (grouped: technical, soft, tools)
Step 5: Languages         (name + proficiency)
Step 6: Projects          (name, description, link, stack — repeatable)
Step 7: Publications /    (title, venue, year — repeatable, optional)
         Conferences
Step 8: Certifications    (name, issuer, year)
Step 9: Life story        (6 open questions for cover letter source material)
Step 10: Extras           (anything else — free text)
```

Life story questions (step 9):

```
1. What originally drew you into this field? Was there a specific moment?
2. What kind of problem makes you lose track of time?
3. What's the thing you've built or done that you're proudest of, and why?
4. How do you prefer to work — alone, in small teams, in large orgs?
5. What do you value most in a workplace?
6. Is there anything about your background that doesn't show up on a CV 
   but you think is important for a hiring manager to understand?
```

### 6.3 ProposalCard component

This is the most important UI component in the product. It renders one CV change proposal with a side-by-side diff.

```typescript
// components/agent/ProposalCard.tsx

interface ProposalCardProps {
  section: string
  before: string
  after: string
  reasoning: string
  impact: 'CRITICAL' | 'RECOMMENDED' | 'POLISH'
  keywordsAdded: string[]
  onAccept: () => void
  onReject: () => void
  onOverride: (text: string) => void
  isLoading: boolean
}

// Impact badge colours:
// CRITICAL     → red background,  red text
// RECOMMENDED  → blue background, blue text
// POLISH       → gray background, gray text

// Diff rendering:
// Split before and after text by word.
// Words in after not in before → highlight green
// Words in before not in after → highlight red strikethrough
// Use a simple word-level diff (no need for Myers diff — word granularity is enough)

// Override mode:
// When user clicks "Change this" (not shown as a button — shown as a link):
//   → show a textarea below the card
//   → placeholder: "Tell me what to do differently — e.g. 'keep the Python mention'
//                   or 'make it shorter' or 'use the word ownership'"
//   → submit calls onOverride(text)
//   → card shows a loading spinner while agent re-drafts
//   → new after text replaces old, override textarea hides
```

### 6.4 StreamStatus component

Connects to the SSE endpoint and updates UI during generation.

```typescript
// components/agent/StreamStatus.tsx
'use client'

import { useEffect, useState } from 'react'

type Phase = 'parsing' | 'researching' | 'analysing' | 'proposing'
           | 'generating_latex' | 'compiling_pdf' | 'done' | 'error'

interface StreamEvent {
  phase: Phase
  message: string
  progress?: number   // 0–100
}

export function StreamStatus({ sessionId }: { sessionId: string }) {
  const [event, setEvent] = useState<StreamEvent | null>(null)

  useEffect(() => {
    const es = new EventSource(`/api/stream/${sessionId}`)
    es.onmessage = (e) => setEvent(JSON.parse(e.data))
    es.onerror = () => es.close()
    return () => es.close()
  }, [sessionId])

  // Renders a progress bar + current phase message
  // e.g. "Researching Stripe — checking recent engineering blog posts..."
}
```

---

## 7. Backend — API Routes

All routes are under `/app/api/`. All use `export const runtime = 'nodejs'` (not edge — tectonic and some LLM calls exceed edge limits).

### 7.1 `POST /api/agent/start`

Creates the session in Redis and Postgres, kicks off phase 1 (parallel: JD parse + company research).

```typescript
// Input
{
  jobDescription: string,   // raw text or extracted from file
  jdFilePath?: string,      // if user uploaded a file
  cvLanguage: string,       // e.g. 'English', 'French', 'Arabic' — user selects on /new page
  clLanguage: string,       // cover letter language — may differ from CV language
}

// What it does:
// 1. Auth check — get user from Supabase session cookie
// 2. Create application row in Postgres (status: 'created')
// 3. Create session object in Redis (TTL: 24h)
// 4. Run jdParser() and researcher() in parallel (Promise.all)
// 5. Run gapAnalyser() with both results
// 6. Store all three outputs in Redis session + Postgres application row
// 7. Update session state → 'BRIEFING', application status → 'briefing'
// 8. Return { sessionId, applicationId }
```

### 7.2 `POST /api/agent/propose`

Generates the next proposal card for the current section.

```typescript
// Input
{ sessionId: string }

// What it does:
// 1. Load session from Redis
// 2. Validate state === 'NEGOTIATING'
// 3. Get current section from session.current_section_index
// 4. Call proposer(section, session) → { before, after, reasoning, impact, keywordsAdded }
// 5. Write proposal to Postgres proposals table
// 6. Store proposal_id in session
// 7. Return proposal card data

// Returns
{
  proposalId: string,
  section: string,
  before: string,
  after: string,
  reasoning: string,
  impact: 'CRITICAL' | 'RECOMMENDED' | 'POLISH',
  keywordsAdded: string[]
}
```

### 7.3 `POST /api/agent/respond`

Handles user's response to a proposal.

```typescript
// Input
{
  sessionId: string,
  proposalId: string,
  action: 'accept' | 'reject' | 'override',
  overrideText?: string   // required if action === 'override'
}

// What it does:
// accept:
//   - Update proposal row: status='accepted', final_text=after_text
//   - Append to session.agreed_changes
//   - Advance section index
//   - If more sections remain → return { next: 'propose' }
//   - If done → update state to 'NEGOTIATION_SUMMARY', return { next: 'summary' }

// reject:
//   - Update proposal row: status='rejected', final_text=before_text
//   - Advance section index (original kept, noted)
//   - Same branching as accept

// override:
//   - Call proposer() again with overrideText appended to prompt
//   - Update proposal row: status='overridden', override_text, final_text=new_after
//   - Do NOT advance section index yet — return new proposal for user to accept/reject
//   - (One re-draft only. If user sends override again, treat as accept of current)
```

### 7.4 `POST /api/generate`

Fills LaTeX template and compiles PDF. Consumes one credit.

```typescript
// Input
{ sessionId: string, applicationId: string }

// What it does:
// 1. Check credits (abort with 402 if 0)
// 2. Load session from Redis
// 3. Call latexFiller(agreedChanges, profile, tone, template) → .tex string
// 4. Call pdfCompiler(texString) → PDF buffer
// 5. Upload PDF to Supabase Storage: cv/{userId}/{applicationId}.pdf
// 6. If cover letter exists: compile that too → cl/{userId}/{applicationId}.pdf
// 7. Update application row: cv_pdf_path, cl_pdf_path, status='done'
// 8. Decrement credit in profiles table
// 9. Delete Redis session (no longer needed)
// 10. Return { cvUrl, clUrl } — signed Supabase Storage URLs (7-day expiry)
```

### 7.5 `GET /api/stream/[sessionId]`

SSE endpoint. Reads from Redis and pushes phase updates to the browser.

```typescript
// Returns a ReadableStream with Content-Type: text/event-stream
// Pushes events as: data: {"phase":"researching","message":"...","progress":30}\n\n
// See section 10 for full SSE spec
```

---

## 8. AI Agent — Full Pipeline

### 8.1 AI provider setup

```typescript
// lib/ai/gemini.ts
import { google } from '@ai-sdk/google'

// Complex tasks: prose generation, multi-step reasoning, tool use
export const geminiPro   = google('gemini-3-1-pro')

// Simple tasks: structured extraction, classifications, template fill
export const geminiFlash = google('gemini-3-1-flash')

// Env var read automatically: GOOGLE_GENERATIVE_AI_API_KEY
```

```typescript
// lib/ai/tools.ts
import { tool } from 'ai'
import { z } from 'zod'

export const webSearchTool = tool({
  description: 'Search the web for current information about a company',
  parameters: z.object({ query: z.string() }),
  execute: async ({ query }) => {
    // implementation: Brave Search / Serper API call
    // or use Gemini native grounding if @ai-sdk/google exposes it
  }
})
```

```typescript
// lib/ai/agents.ts
import { ToolLoopAgent } from 'ai'
import { geminiPro } from './gemini'
import { webSearchTool } from './tools'

export function createResearchAgent() {
  return new ToolLoopAgent({
    model: geminiPro,
    tools: { webSearch: webSearchTool },
    maxSteps: 5,  // prevents runaway loops; research completes in 2-3 steps
    system: `You are researching a company to help a job candidate.
Be specific. Use only information you can verify.`
  })
}
```

**Three AI SDK patterns used across the pipeline:**

- **Pattern A — Structured extraction** (most phases): `generateObject({ model, schema, system, prompt })` → typed, validated object. No `JSON.parse()`, no code-fence stripping, no manual retry for schema failures.
- **Pattern B — Tool-calling agent loop** (company research): `ToolLoopAgent.run()` → `generateObject` for structuring the result.
- **Pattern C — Free-text generation** (LaTeX fill): `generateText({ model, system, prompt })` → raw string. Used only when output is not schema-bound.

### 8.2 Phase 1a — JD Parser (gemini-3-1-pro + generateObject)

```typescript
// lib/agent/jd-parser.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiPro } from '@/lib/ai/gemini'

const JDSchema = z.object({
  role_title:        z.string(),
  company_name:      z.string(),
  seniority:         z.enum(['junior','mid','senior','lead','principal','unknown']),
  employment_type:   z.string(),
  required_skills:   z.array(z.string()),
  preferred_skills:  z.array(z.string()),
  responsibilities:  z.array(z.string()),
  culture_signals:   z.array(z.string()),
  tech_stack:        z.array(z.string()),
  years_required:    z.number().nullable(),
  domain:            z.string(),
  tone:              z.enum(['formal','startup','technical','mixed']),
  location:          z.string().nullable(),
  remote:            z.boolean().nullable()
})

export async function parseJD(jdText: string): Promise<JDData> {
  const { object } = await generateObject({
    model: geminiPro,
    schema: JDSchema,
    system: `You are a senior technical recruiter. Extract structured data from the job description.
Match the language of the job description exactly — do not translate.`,
    prompt: `Job description:\n${jdText}`
  })
  return object
}
```

`generateObject()` validates against the Zod schema before returning. Retries schema failures automatically (default `maxRetries: 2`).

### 8.3 Phase 1b — Company Researcher (gemini-3-1-pro + ToolLoopAgent)

```typescript
// lib/agent/researcher.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiFlash } from '@/lib/ai/gemini'
import { createResearchAgent } from '@/lib/ai/agents'

const CompanySchema = z.object({
  mission:           z.string().nullable(),
  product:           z.string().nullable(),
  size:              z.string().nullable(),
  stage:             z.string().nullable(),
  tech_culture:      z.array(z.string()),
  recent_news:       z.array(z.string()),
  values:            z.array(z.string()),
  interview_signals: z.array(z.string())
})

export async function researchCompany(
  companyName: string,
  roleTitle: string
): Promise<CompanyData> {
  const agent = createResearchAgent()
  const result = await agent.run(
    `Research ${companyName}. Role: ${roleTitle}.
     Find mission, product, culture, recent news, and interview signals.`
  )
  // Structure the free-text research result with geminiFlash + generateObject
  const { object } = await generateObject({
    model: geminiFlash,
    schema: CompanySchema,
    prompt: `Extract structured company data from this research:\n${result.text}`
  })
  return object
}
```

### 8.4 Phase 1c — Gap Analyser (gemini-3-1-flash + generateObject)

```typescript
// lib/agent/gap-analyser.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiFlash } from '@/lib/ai/gemini'

const GapSchema = z.object({
  missing_keywords:      z.array(z.string()),
  undersold_strengths:   z.array(z.string()),
  sections_to_rewrite:   z.array(z.enum(['summary','experience','skills','projects'])),
  ordering_issues:       z.array(z.string()),
  tone_gap:              z.string().nullable()
})

export async function analyseGaps(
  jd: JDData,
  profile: Profile
): Promise<GapData> {
  const { object } = await generateObject({
    model: geminiFlash,
    schema: GapSchema,
    system: `You are a senior recruiter identifying gaps between a candidate profile and a JD.
Never fabricate. Only identify real, addressable gaps. Use the langugue of cv: ${session.cvLanguage}.`,
    prompt: `JD: ${JSON.stringify(jd)}\nProfile: ${JSON.stringify(profile)}`
  })
  return object
}
```

### 8.5 Phase 2 — Section Proposer (gemini-3-1-pro + generateObject)

Recruiter-voice reasoning quality is the product's primary differentiator — gemini-3-1-pro used throughout.

```typescript
// lib/agent/proposer.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiPro } from '@/lib/ai/gemini'

const ProposalSchema = z.object({
  before:           z.string(),
  after:            z.string(),
  reasoning:        z.string(),
  impact:           z.enum(['CRITICAL','RECOMMENDED','POLISH']),
  keywords_added:   z.array(z.string())
})

export async function proposeChange(
  section: SectionName,
  currentText: string,
  session: SessionContext
): Promise<Proposal> {
  const { jd, company, gaps, tone } = session

  const { object } = await generateObject({
    model: geminiPro,
    schema: ProposalSchema,
    system: `You are a senior recruiter and career coach with 15 years of experience.
You write with authority, warmth, and precision. Never pad. Never use filler phrases.
Never invent experience or skills the candidate does not have.
NEVER say "Certainly!", "Great question!", "Absolutely!", or similar filler.
use the language: ${session.cv_language}.`,
    prompt: `Rewrite the ${section} section of this CV to better match the target role.

CURRENT TEXT:
${currentText}

JD context: ${JSON.stringify(jd)}
Company context: ${JSON.stringify(company)}
Gap analysis: ${JSON.stringify(gaps)}
Tone: ${tone}

reasoning must be 1-3 sentences in recruiter voice explaining why this change matters for THIS role at THIS company.
Do not explain what you changed — explain why it matters.`
  })
  return object
}

// Override re-draft — honours user constraint exactly
export async function redraftWithOverride(
  originalProposal: Proposal,
  overrideText: string,
  session: SessionContext
): Promise<Proposal> {
  const { jd, tone } = session

  const { object } = await generateObject({
    model: geminiPro,
    schema: ProposalSchema,
    system: `You are a senior recruiter rewriting a CV section.
The candidate has given you a specific instruction. Honour it exactly.
Do not argue, explain, or offer alternatives. Just honour the instruction.
Write in the language ${session.cv_language}.`,
    prompt: `Original before: ${originalProposal.before}
Your previous draft: ${originalProposal.after}
Candidate instruction: "${overrideText}"

JD: ${JSON.stringify(jd)}
Tone: ${tone}

Rewrite the after section honouring the candidate's instruction exactly.`
  })
  return object
}
```

### 8.6 Phase 3a — CL Question Generator (gemini-3-1-pro + generateObject)

```typescript
// lib/agent/cl-interviewer.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiPro } from '@/lib/ai/gemini'

export async function generateCLQuestions(session: SessionContext): Promise<string[]> {
  const { object } = await generateObject({
    model: geminiPro,
    schema: z.object({ questions: z.array(z.string()).min(2).max(3) }),
    system: `You are a career coach preparing to write a cover letter.
Generate 2-3 specific questions to surface personal details that will make the letter feel human.
Questions must reference something concrete from the company research.
Bad question: "Why do you want to work here?"
Good question: "You've worked in fintech before — is there a specific moment that made payments infrastructure feel important to you? Stripe's JD mentions 'moving money for the internet' and that's likely to come up."`,
    prompt: `Life story: ${JSON.stringify(session.profile.life_story)}
Company: ${JSON.stringify(session.company)}
JD: ${JSON.stringify(session.jd)}`
  })
  return object.questions
}
```

### 8.7 Phase 3b — Cover Letter Writer (gemini-3-1-pro + generateObject)

```typescript
// lib/agent/cl-writer.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiPro } from '@/lib/ai/gemini'

export async function writeCoverLetter(session: SessionContext): Promise<string> {
  const forbidden = [
    'passionate', 'leverage', 'synergy', 'dynamic team',
    'fast-paced environment', 'I am writing to express my interest'
  ]

  const { object } = await generateObject({
    model: geminiPro,
    schema: z.object({ letter: z.string() }),
    system: `You are a senior career coach writing a cover letter.
Write like a human, not an AI. The letter must feel like the candidate wrote it themselves.
FORBIDDEN words and phrases (avoid equivalents in any language too): ${forbidden.join(', ')}
Never open with the candidate's name or a generic salutation as the first content sentence.
Weave in at least one specific detail from the company research — not generic praise.
Use at least one direct answer from the interview in the body.
Length: exactly 3 paragraphs. No more.
Tone: ${session.tone}
Write in this language: ${session.cl_language}`,
    prompt: `Life story: ${JSON.stringify(session.profile.life_story)}
Interview answers: ${JSON.stringify(session.cl_interview_answers)}
Company: ${JSON.stringify(session.company)}
JD: ${JSON.stringify(session.jd)}
Agreed CV summary (for consistency): ${JSON.stringify(session.agreed_changes)}`
  })
  return object.letter
}
```

---

## 9. Session State (Upstash Redis)

### 9.1 Client setup

```typescript
// lib/redis/client.ts
import { Redis } from '@upstash/redis'

export const redis = Redis.fromEnv()
// Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN automatically
```

### 9.2 Session schema

```typescript
// lib/agent/session.ts

type AgentState =
  | 'IDLE' | 'PARSING' | 'BRIEFING' | 'TONE_GATE'
  | 'NEGOTIATING' | 'NEGOTIATION_SUMMARY' | 'CL_GATE'
  | 'CL_INTERVIEW' | 'CL_DRAFTING' | 'CL_REVISION'
  | 'GENERATING' | 'DONE' | 'ERROR'

interface SessionContext {
  session_id: string
  application_id: string
  user_id: string
  state: AgentState
  cv_language: string   // language for the CV — inferred from JD or user instruction (free-form, e.g. 'English', 'French', 'Arabic')
  cl_language: string   // language for the cover letter — may differ from cv_language
  created_at: string

  // Phase 1 outputs
  jd: JDData | null
  company: CompanyData | null
  gaps: GapData | null
  user_corrections: string[]

  // Profile snapshot (copied at session start, not re-fetched)
  profile: Profile

  // Phase 2
  tone: 'formal' | 'conversational' | 'technical' | null
  sections_to_process: SectionName[]   // ordered list from gap analysis
  current_section_index: number
  proposals: { id: string; status: string }[]
  agreed_changes: AgreedChange[]

  // Phase 3
  cl_requested: boolean | null
  cl_questions: string[]
  cl_interview_answers: { question: string; answer: string }[]
  cl_draft: string | null
  cl_approved: boolean
  cl_revision_count: number  // max 1

  // SSE progress (written here, read by /api/stream)
  stream_phase: string
  stream_message: string
  stream_progress: number
}

const SESSION_TTL = 60 * 60 * 24  // 24 hours in seconds

export async function getSession(sessionId: string): Promise<SessionContext> {
  const data = await redis.get<SessionContext>(`session:${sessionId}`)
  if (!data) throw new Error('Session expired or not found')
  return data
}

export async function updateSession(
  sessionId: string,
  patch: Partial<SessionContext>
): Promise<SessionContext> {
  const current = await getSession(sessionId)
  const updated = { ...current, ...patch }
  await redis.set(`session:${sessionId}`, updated, { ex: SESSION_TTL })
  return updated
}

export async function deleteSession(sessionId: string): Promise<void> {
  await redis.del(`session:${sessionId}`)
}
```

### 9.3 State transitions

State is always updated atomically with `updateSession`. No state transition happens without the full context being written back. The state machine validates that transitions are legal before executing:

```typescript
// lib/agent/state-machine.ts

const validTransitions: Record<AgentState, AgentState[]> = {
  IDLE:                  ['PARSING'],
  PARSING:               ['BRIEFING'],
  BRIEFING:              ['TONE_GATE'],
  TONE_GATE:             ['NEGOTIATING'],
  NEGOTIATING:           ['NEGOTIATION_SUMMARY'],
  NEGOTIATION_SUMMARY:   ['CL_GATE'],
  CL_GATE:               ['CL_INTERVIEW', 'GENERATING'],
  CL_INTERVIEW:          ['CL_DRAFTING'],
  CL_DRAFTING:           ['CL_REVISION', 'GENERATING'],
  CL_REVISION:           ['GENERATING'],
  GENERATING:            ['DONE', 'ERROR'],
  DONE:                  [],
  ERROR:                 ['GENERATING']
}

export function assertValidTransition(from: AgentState, to: AgentState): void {
  if (!validTransitions[from].includes(to)) {
    throw new Error(`Invalid transition: ${from} → ${to}`)
  }
}
```

---

## 10. SSE Streaming

### 10.1 How it works

The browser opens an `EventSource` connection to `/api/stream/[sessionId]` immediately after starting a session. This connection stays open. Every time the server writes `stream_phase`, `stream_message`, or `stream_progress` to the Redis session, the SSE endpoint picks it up and pushes it to the browser.

```
Browser                     /api/stream/[sessionId]            Redis
  |                                   |                           |
  |-- GET /api/stream/abc ----------->|                           |
  |                                   |-- POLL session:abc ------>|
  |                                   |<- { stream_phase: '...' } |
  |<-- data: {...} -------------------|                           |
  |                                   |-- POLL (every 800ms) ---->|
  ...
  |                                   |<- { state: 'DONE' } ------|
  |<-- data: { phase:'done' } --------|                           |
  |-- EventSource.close() ----------->|                           |
```

### 10.2 SSE route

```typescript
// app/api/stream/[sessionId]/route.ts
export const runtime = 'nodejs'

import { NextRequest } from 'next/server'
import { redis } from '@/lib/redis/client'

export async function GET(
  request: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  const { sessionId } = params

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(`data: ${JSON.stringify(data)}\n\n`)
      }

      let done = false
      while (!done) {
        const session = await redis.get<{ state: string; stream_phase: string;
          stream_message: string; stream_progress: number }>(`session:${sessionId}`)

        if (!session) {
          send({ phase: 'error', message: 'Session not found' })
          break
        }

        send({
          phase: session.stream_phase,
          message: session.stream_message,
          progress: session.stream_progress,
          state: session.state
        })

        if (session.state === 'DONE' || session.state === 'ERROR') {
          done = true
        } else {
          await new Promise(r => setTimeout(r, 800))  // poll every 800ms
        }
      }

      controller.close()
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    }
  })
}
```

### 10.3 SSE events emitted per phase

| Phase | Message example | Progress |
|---|---|---|
| `parsing` | "Reading the job description..." | 10 |
| `researching` | "Looking into Stripe — checking their engineering blog..." | 25 |
| `analysing` | "Identifying gaps between your profile and the role..." | 40 |
| `proposing` | "Rewriting your summary section..." | 55 |
| `generating_latex` | "Filling your CV template..." | 75 |
| `compiling_pdf` | "Compiling PDF..." | 90 |
| `done` | "Your CV is ready." | 100 |
| `error` | "Something went wrong — please retry." | 0 |

---

## 11. PDF Generation Pipeline

### 11.1 LaTeX template system

Three `.tex` templates in `/templates/`. Each has named placeholder tokens:

```latex
% templates/faangpath-formal.tex (excerpt)

\begin{document}

% ── HEADER ──────────────────────────────────────────
\begin{center}
  {\LARGE \textbf{<<FULL_NAME>>}} \\[4pt]
  <<LOCATION>> \quad | \quad <<EMAIL>> \quad | \quad <<PHONE>> \\
  \href{<<LINKEDIN>>}{LinkedIn} \quad | \quad \href{<<GITHUB>>}{GitHub}
\end{center}

% ── SUMMARY ─────────────────────────────────────────
\section*{Professional Summary}
<<SUMMARY>>

% ── EXPERIENCE ──────────────────────────────────────
\section*{Experience}
<<EXPERIENCE_BLOCKS>>
% Each block: \textbf{Title} \hfill Dates \\ Company \\ \begin{itemize}...\end{itemize}

% ── SKILLS ──────────────────────────────────────────
\section*{Skills}
<<SKILLS_TABLE>>

\end{document}
```

### 11.2 LaTeX filler (gemini-3-1-flash + generateText)

```typescript
// lib/pdf/latex-filler.ts
import { generateText } from 'ai'
import { geminiFlash } from '@/lib/ai/gemini'

export async function fillLatexTemplate(
  templateName: string,
  agreedChanges: AgreedChange[],
  profile: Profile,
  cvLanguage: string  // e.g. 'English', 'French', 'Arabic' — passed from session.cv_language
): Promise<string> {
  const template = fs.readFileSync(`templates/${templateName}.tex`, 'utf8')

  const system = `You are filling a LaTeX CV template. Rules:
1. Use ONLY content from agreed_changes for sections that were negotiated.
2. Use profile data for sections not negotiated.
3. Escape ALL LaTeX special characters: & % $ # _ { } ~ ^ \\
4. Return the complete .tex file as a string. No markdown. No explanation.
5. Write all CV text in: ${cvLanguage}`

  const user = `Template:
${template}

Agreed changes: ${JSON.stringify(agreedChanges)}
Profile: ${JSON.stringify(profile)}`

  // generateText used here (not generateObject) because output is a raw .tex string, not a typed schema
  const { text } = await generateText({ model: geminiFlash, system, prompt: user })
  return text
}
```

### 11.3 PDF compiler (Tectonic)

Tectonic is a self-contained LaTeX compiler. On Vercel, it runs inside a serverless function. The binary is bundled in the repo.

```typescript
// lib/pdf/compiler.ts
import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import os from 'os'

export async function compileTex(texContent: string): Promise<Buffer> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cvcraft-'))
  const texPath = path.join(tmpDir, 'cv.tex')
  const pdfPath = path.join(tmpDir, 'cv.pdf')

  try {
    fs.writeFileSync(texPath, texContent)

    execSync(`tectonic ${texPath} --outdir ${tmpDir} --keep-logs`, {
      timeout: 50000,  // 50s — Vercel function limit is 60s
      env: { ...process.env, HOME: tmpDir }
    })

    if (!fs.existsSync(pdfPath)) {
      const log = fs.readFileSync(path.join(tmpDir, 'cv.log'), 'utf8')
      throw new Error(`Tectonic failed:\n${log.slice(-500)}`)
    }

    return fs.readFileSync(pdfPath)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}
```

> **Vercel note:** The `tectonic` binary must be committed to the repo at `/bin/tectonic` and marked executable. Add to `vercel.json`:
> ```json
> { "functions": { "app/api/generate/route.ts": { "maxDuration": 60 } } }
> ```

---

## 12. File Storage (Supabase Storage)

### 12.1 Bucket setup

Two buckets, both private (no public access):

```sql
-- Run in Supabase dashboard SQL editor

insert into storage.buckets (id, name, public)
values ('jd-uploads', 'jd-uploads', false);

insert into storage.buckets (id, name, public)
values ('generated-pdfs', 'generated-pdfs', false);

-- RLS: users can only access their own folder
create policy "User JD upload access"
  on storage.objects for all
  using (bucket_id = 'jd-uploads' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "User PDF access"
  on storage.objects for all
  using (bucket_id = 'generated-pdfs' and auth.uid()::text = (storage.foldername(name))[1]);
```

### 12.2 Upload helpers

```typescript
// lib/storage/uploads.ts

export async function uploadJD(
  file: File,
  userId: string,
  applicationId: string
): Promise<string> {
  const supabase = createServerSupabaseClient()
  const ext = file.name.split('.').pop()
  const path = `${userId}/${applicationId}/jd.${ext}`

  const { error } = await supabase.storage
    .from('jd-uploads')
    .upload(path, file, { upsert: true })

  if (error) throw error
  return path
}

export async function uploadPDF(
  pdfBuffer: Buffer,
  userId: string,
  applicationId: string,
  type: 'cv' | 'cl'
): Promise<string> {
  const supabase = createServerSupabaseClient()
  const path = `${userId}/${applicationId}/${type}.pdf`

  const { error } = await supabase.storage
    .from('generated-pdfs')
    .upload(path, pdfBuffer, { contentType: 'application/pdf', upsert: true })

  if (error) throw error
  return path
}

export async function getSignedURL(bucket: string, path: string): Promise<string> {
  const supabase = createServerSupabaseClient()
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60 * 60 * 24 * 7)  // 7 days

  if (error || !data) throw error
  return data.signedUrl
}
```

---

## 13. Freemium Credit System

### 13.1 Credit check and decrement

```typescript
// lib/credits/index.ts

export async function checkCredits(userId: string): Promise<number> {
  const supabase = createServerSupabaseClient()

  // Reset credits if the reset date has passed
  await supabase.rpc('maybe_reset_credits', { user_id: userId })

  const { data } = await supabase
    .from('profiles')
    .select('generation_credits')
    .eq('id', userId)
    .single()

  return data?.generation_credits ?? 0
}

export async function consumeCredit(userId: string): Promise<void> {
  const supabase = createServerSupabaseClient()
  const { error } = await supabase.rpc('consume_credit', { user_id: userId })
  if (error) throw error
}
```

```sql
-- Postgres functions

create or replace function maybe_reset_credits(user_id uuid)
returns void as $$
begin
  update profiles
  set generation_credits = 3,
      credits_reset_at = now() + interval '1 month'
  where id = user_id
    and credits_reset_at < now();
end;
$$ language plpgsql security definer;

create or replace function consume_credit(user_id uuid)
returns void as $$
begin
  update profiles
  set generation_credits = generation_credits - 1
  where id = user_id
    and generation_credits > 0;

  if not found then
    raise exception 'No credits remaining';
  end if;
end;
$$ language plpgsql security definer;
```

### 13.2 Credit gate in API

```typescript
// Inside /api/generate/route.ts

const credits = await checkCredits(userId)
if (credits <= 0) {
  return Response.json(
    { error: 'no_credits', message: 'You have used all 3 free generations this month.' },
    { status: 402 }
  )
}
```

The frontend shows the credit count in the top nav. On 402, it renders an upgrade nudge (no Stripe yet — just a "coming soon" modal).

---

## 14. LLM routing — Gemini Pro vs Gemini Flash

```typescript
// lib/ai/gemini.ts
import { google } from '@ai-sdk/google'

export const geminiPro   = google('gemini-3-1-pro')   // complex reasoning + prose
export const geminiFlash = google('gemini-3-1-flash')  // fast structured extraction

type Task =
  | 'jd_parse'              // large JD → full reasoning capacity
  | 'company_research'      // multi-step tool loop + synthesis
  | 'gap_analysis'          // structured comparison, no prose
  | 'cv_propose'            // recruiter voice rewrite — core product value
  | 'cv_override'           // rewrite honouring user constraint precisely
  | 'cl_questions'          // must feel specific and company-aware
  | 'cl_write'              // highest quality requirement
  | 'latex_fill'            // mechanical template substitution
  | 'company_name_extract'  // trivial one-field extraction
  | 'status_check'          // internal state query, not user-facing

export const TASK_MODEL: Record<Task, 'pro' | 'flash'> = {
  jd_parse:              'pro',
  company_research:      'pro',
  gap_analysis:          'flash',
  cv_propose:            'pro',
  cv_override:           'pro',
  cl_questions:          'pro',
  cl_write:              'pro',
  latex_fill:            'flash',
  company_name_extract:  'flash',
  status_check:          'flash'
}
```

**Routing rationale:**

| Task | Model | Reason |
|---|---|---|
| `jd_parse` | Pro | Long multi-section documents requiring nuanced role signal extraction |
| `company_research` | Pro | Multi-step tool loop; reasoning across retrieved pages + synthesis |
| `gap_analysis` | Flash | Structured comparison of two JSON objects; no prose generation |
| `cv_propose` | Pro | Recruiter-voice quality is the product's primary differentiator; users feel this directly |
| `cv_override` | Pro | Must honour user constraint with precision; low tolerance for drift |
| `cl_questions` | Pro | Questions must feel specific and company-aware, not generic |
| `cl_write` | Pro | Highest quality requirement; cover letter is judged by the user in real time |
| `latex_fill` | Flash | Mechanical template substitution; correctness over creativity |
| `company_name_extract` | Flash | Trivial one-field extraction |
| `status_check` | Flash | Internal state query, not user-facing |

**`generateObject()` replaces all manual JSON handling:**

`generateObject()` with Zod schemas replaces all `JSON.parse()` + `safeParseJSON()` calls and code-fence stripping. The AI SDK validates output against the schema before returning it, and retries schema validation failures automatically (`maxRetries: 2` default). A custom retry wrapper is no longer needed for JSON failures — only network-level retries (rate limits, 5xx) remain relevant, handled in `lib/ai/retry.ts`.

---

## 15. Data Flow — End to End

This is the complete request sequence for one full application session.

```
USER                    BROWSER                  API                   EXTERNAL
────                    ───────                  ───                   ────────

1. Submits JD
                        POST /api/agent/start
                                                 Create application (Supabase)
                                                 Create session (Redis)
                                                 parseJD() ──────────────────> Gemini Pro
                                                 researchCompany() ──────────> Gemini Pro + tools
                                                 analyseGaps()  ─────────────> Gemini Flash
                                                 Update session state: BRIEFING
                        ← { sessionId }

2. SSE opens
                        GET /api/stream/[id]     Poll Redis every 800ms
                        ← events stream          Push phase updates

3. Brief shown
   User confirms
                        POST /api/agent/confirm-brief
                                                 Update state: TONE_GATE

4. Tone selected
                        POST /api/agent/set-tone
                                                 Update session, state: NEGOTIATING

5. Loop — per section
                        POST /api/agent/propose
                                                 proposeChange() ────────────> Gemini Pro
                                                 Write proposal (Supabase)
                        ← proposal card

   User responds
                        POST /api/agent/respond
                                                 accept → lock change, advance index
                                                 reject → note, advance index
                                                 override → redraftWithOverride() → Gemini Pro
                                                           → return new proposal

   [repeat until all sections done]
                                                 state: NEGOTIATION_SUMMARY

6. Summary confirmed
                        POST /api/agent/cl-gate
   User: yes CL                                  state: CL_INTERVIEW

7. CL questions
                        POST /api/agent/cl-interview (get questions)
                                                 generateCLQuestions() ──────> Gemini Pro
                        ← 2-3 questions

   User answers
                        POST /api/agent/cl-interview (submit answers)
                                                 Store answers, state: CL_DRAFTING

8. CL draft
                        POST /api/agent/cl-draft
                                                 writeCoverLetter() ─────────> Gemini Pro
                        ← cover letter text

   User approves (or overrides once)
                        POST /api/agent/cl-respond
                                                 state: GENERATING

9. Generate
                        POST /api/generate
                                                 Check credits
                                                 fillLatexTemplate() ────────> Gemini Flash
                                                 compileTex() (tectonic)
                                                 uploadPDF() (Supabase Storage)
                                                 consumeCredit()
                                                 Update application: status=done
                                                 Delete Redis session
                        ← { cvUrl, clUrl }

10. Download page
    User downloads PDF
```

---

## 16. Error Handling

### 16.1 LLM failures

All LLM calls use `generateObject()` from the Vercel AI SDK. Schema validation failures are retried automatically by the SDK (`maxRetries: 2` default) — no manual `safeParseJSON` or code-fence stripping is needed.

Network-level failures (rate limits, 5xx from Google's API) are wrapped in a retry helper with exponential backoff:

```typescript
// lib/ai/retry.ts

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 1000
): Promise<T> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i === maxAttempts - 1) throw err
      await new Promise(r => setTimeout(r, baseDelayMs * 2 ** i))
    }
  }
  throw new Error('Unreachable')
}
```

### 17.2 PDF compilation failures

```typescript
// In compiler.ts — on failure, log the .log file and surface a clean error
// The session state moves to ERROR
// The user sees: "PDF compilation failed. Your changes are saved — click retry."
// Retry re-runs only the LaTeX fill + compile, not the full agent
```

### 17.3 Session expiry

If the user returns after 24h and the Redis session is gone:

- The Postgres `applications` row still exists with all phase outputs stored in JSONB.
- The API detects missing Redis session and attempts to restore from Postgres.
- If the application was in `NEGOTIATING` state when it expired, the user is shown: "Your session expired. Your profile and the JD are saved — start a new session for this job to continue."

### 17.4 API error response shape

All API routes return consistent error shapes:

```typescript
type APIError = {
  error: string         // machine-readable code
  message: string       // human-readable, shown in UI
  retryable: boolean
}

// Examples:
// { error: 'no_credits', message: 'You have used all 3 free generations.', retryable: false }
// { error: 'llm_timeout', message: 'The AI took too long. Please try again.', retryable: true }
// { error: 'session_expired', message: 'Your session expired after 24 hours.', retryable: false }
// { error: 'pdf_compile_failed', message: 'PDF compilation failed. Click retry.', retryable: true }
```

---

## 17. Vercel Deployment Config

```json
// vercel.json
{
  "functions": {
    "app/api/generate/route.ts": { "maxDuration": 60 },
    "app/api/agent/start/route.ts": { "maxDuration": 30 },
    "app/api/stream/[sessionId]/route.ts": { "maxDuration": 300 }
  },
  "env": {
    "NEXT_PUBLIC_SUPABASE_URL": "@supabase_url",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY": "@supabase_anon_key"
  }
}
```

**Critical Vercel constraints:**

| Route | Timeout | Why |
|---|---|---|
| `/api/generate` | 60s | LaTeX compilation can take 30–50s |
| `/api/agent/start` | 30s | Company research (web search) can be slow |
| `/api/stream/[id]` | 300s | SSE connection must stay open |
| All other agent routes | 10s (default) | Fast Redis + LLM calls |

**Tectonic binary:**

Commit the Linux x86_64 tectonic binary to `/bin/tectonic`. Add to `.gitattributes`:

```
bin/tectonic binary
```

Ensure it's executable. Vercel runs on Amazon Linux 2 — the binary must be compiled for that target.

### 17.2 Next.js 16 — breaking changes to address

| Change | Impact on CVCraft | Action required |
|---|---|---|
| `cookies()` is now async | `lib/supabase/server.ts`, all Server Components using cookies | `const cookieStore = await cookies()` |
| `headers()` is now async | Any Server Component reading request headers | `const headersList = await headers()` |
| `params` is async in route handlers | All `app/api/` dynamic routes | `const { id } = await params` |
| Turbopack is default bundler | `next.config.ts` | No action — no custom Webpack plugins used |
| React Compiler enabled by default | All components | No action required; additive. Use `'use no memo'` per file to opt out if a component breaks |
| `middleware` → `proxy` for Node runtime | `middleware.ts` | No action — CVCraft uses Edge runtime |

---

## 18. Build Order and Milestones

### Sprint 1 — Auth + profile (week 1–2)
- [ ] Supabase project setup, Google OAuth configured
- [ ] `/login` page with Google sign-in button
- [ ] Auth callback route
- [ ] Middleware route protection
- [ ] Profiles table + RLS
- [ ] Onboarding form (all 10 steps)
- [ ] Dashboard skeleton (empty state)

**Gate:** Can a user sign in with Google and fill their profile? Profile saved to Postgres?

### Sprint 2 — JD ingestion + phase 1 (week 3)
- [ ] JD upload form (text + file)
- [ ] Applications table + RLS
- [ ] `/api/agent/start` route
- [ ] `lib/ai/gemini.ts` — Google provider setup (`geminiPro`, `geminiFlash`)
- [ ] `lib/ai/tools.ts` — `webSearchTool` definition
- [ ] `lib/ai/agents.ts` — `createResearchAgent()` with `ToolLoopAgent`
- [ ] `jd-parser.ts`, `researcher.ts`, `gap-analyser.ts`
- [ ] Session schema in Redis
- [ ] Log all three outputs to console — no UI yet

**Gate:** Paste a real JD. Does the gap analysis output make sense?

### Sprint 3 — ProposalCard UI (week 4)
- [ ] `ProposalCard.tsx` with mock data (hardcoded before/after)
- [ ] Word-level diff rendering
- [ ] Impact badge (CRITICAL / RECOMMENDED / POLISH)
- [ ] Accept / reject / override interaction
- [ ] Override textarea + submit

**Gate:** Show this to 5 people who've recently job-hunted. Is the diff immediately readable? Does the override flow feel natural?

### Sprint 4 — Full negotiation loop (week 5–6)
- [ ] `proposer.ts` + `state-machine.ts`
- [ ] `/api/agent/propose` and `/api/agent/respond`
- [ ] `/session/[id]/negotiate` page wired to real API
- [ ] SSE endpoint + `StreamStatus.tsx`
- [ ] Intelligence brief page + confirm-brief route
- [ ] Tone selector + set-tone route
- [ ] Negotiation summary page

**Gate:** Full negotiation loop with a real JD and real profile. Are the proposals good?

### Sprint 5 — Cover letter flow (week 7)
- [ ] `cl-interviewer.ts`, `cl-writer.ts`
- [ ] `/api/agent/cl-*` routes
- [ ] `CLInterviewChat.tsx`, `CLDraftView.tsx`
- [ ] Cover letter page

**Gate:** Does the cover letter feel personal and non-generic? Run it with your own profile.

### Sprint 6 — PDF generation (week 8)
- [ ] LaTeX templates (all 3 tone variants)
- [ ] `latex-filler.ts`
- [ ] Tectonic binary setup + `compiler.ts`
- [ ] Supabase Storage buckets + upload helpers
- [ ] `/api/generate` end to end
- [ ] Done page with download links
- [ ] Credit system (check + consume)

**Gate:** Does the generated PDF look good? Test all three tone variants.

### Sprint 7 — Polish and hardening (week 9)
- [ ] Error handling across all API routes
- [ ] Session expiry recovery flow
- [ ] PDF compile retry UI
- [ ] Verify `generateObject()` catches malformed model responses without manual JSON parsing
- [ ] Confirm `maxSteps` cap in `ToolLoopAgent` is never exceeded in production runs
- [ ] Audit all remaining `JSON.parse()` calls — none should remain after AI SDK migration

### Sprint 8 — Performance and monitoring (week 10)
- [ ] Retry helper on all LLM calls
- [ ] Vercel deployment + environment variable setup
- [ ] End-to-end test with real users

---

*CVCraft Technical Spec v1.0 — last updated April 2026*
