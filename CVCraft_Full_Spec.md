# CVCraft — Full Technical Specification

> **Stack:** Next.js 14 (App Router) · Supabase (Auth + Postgres + Storage) · Upstash Redis · Claude claude-sonnet-4-6 + GPT-4o · Tectonic (LaTeX → PDF) · Vercel · SSE streaming  
> **Version:** 1.0 · English + German output · Freemium (no payments integration yet)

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
14. [i18n — English + German](#14-i18n--english--german)
15. [LLM routing — Claude vs GPT-4o](#15-llm-routing--claude-vs-gpt-4o)
16. [Data flow — end to end](#16-data-flow--end-to-end)
17. [Error handling](#17-error-handling)
18. [Vercel deployment config](#18-vercel-deployment-config)
19. [Build order and milestones](#19-build-order-and-milestones)

---

## 1. Architecture Overview

```
Browser (Next.js 14 App Router)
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
  ├── LLM APIs
  │     ├── Anthropic       Claude claude-sonnet-4-6  → cover letter, research, voice
  │     └── OpenAI          GPT-4o           → JD parsing, gap analysis, LaTeX fill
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
| LLM | Claude + GPT-4o | Claude for human writing quality, GPT-4o for structured JSON extraction |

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
│   ├── llm/
│   │   ├── claude.ts                   Anthropic SDK wrapper
│   │   ├── openai.ts                   OpenAI SDK wrapper
│   │   └── router.ts                   Task → LLM routing
│   ├── agent/
│   │   ├── session.ts                  Session read/write helpers
│   │   ├── jd-parser.ts                Phase 1a: JD extraction
│   │   ├── researcher.ts               Phase 1b: company research
│   │   ├── gap-analyser.ts             Phase 1c: gap analysis
│   │   ├── proposer.ts                 Phase 2: section rewriter
│   │   ├── cl-interviewer.ts           Phase 3a: CL question generator
│   │   ├── cl-writer.ts                Phase 3b: CL drafter
│   │   └── state-machine.ts            State transitions + validation
│   ├── pdf/
│   │   ├── latex-filler.ts             Template population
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

# LLMs
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...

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
  preferred_language text default 'en',  -- 'en' | 'de'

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
  output_language text default 'en',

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
```

### 4.3 `proposals`

Each proposal card generated during negotiation. Stored for session recovery and analytics.

```sql
create table proposals (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz default now(),
  application_id  uuid not null references applications(id) on delete cascade,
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

export function createServerSupabaseClient() {
  const cookieStore = cookies()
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

---

## 6. Frontend — Pages and Components

### 6.1 Page map

| Route | Purpose | Auth |
|---|---|---|
| `/` | Landing page | Public |
| `/login` | Google sign-in | Public |
| `/onboarding` | Multi-step profile form | Required |
| `/dashboard` | Past applications grid | Required |
| `/new` | JD upload + language picker | Required |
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
  outputLanguage: 'en' | 'de'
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

### 8.1 LLM clients

```typescript
// lib/llm/claude.ts
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function callClaude(systemPrompt: string, userPrompt: string): Promise<string> {
  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }]
  })
  return (msg.content[0] as { type: 'text'; text: string }).text
}

// lib/llm/openai.ts
import OpenAI from 'openai'

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export async function callGPT4o(systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await client.chat.completions.create({
    model: 'gpt-4o',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]
  })
  return res.choices[0].message.content!
}
```

### 8.2 Phase 1a — JD Parser (GPT-4o)

```typescript
// lib/agent/jd-parser.ts

export async function parseJD(jdText: string, language: 'en' | 'de'): Promise<JDData> {
  const system = `You are a senior technical recruiter. Extract structured data from the job description.
Output language for fields: ${language === 'de' ? 'German' : 'English'}.
Return ONLY valid JSON. No other text.`

  const user = `Job description:
${jdText}

Return this exact JSON shape:
{
  "role_title": string,
  "company_name": string,
  "seniority": "junior" | "mid" | "senior" | "lead" | "principal" | "unknown",
  "employment_type": string,
  "required_skills": string[],
  "preferred_skills": string[],
  "responsibilities": string[],
  "culture_signals": string[],
  "tech_stack": string[],
  "years_required": number | null,
  "domain": string,
  "tone": "formal" | "startup" | "technical" | "mixed",
  "location": string | null,
  "remote": boolean | null
}`

  const raw = await callGPT4o(system, user)
  return JSON.parse(raw) as JDData
}
```

### 8.3 Phase 1b — Company Researcher (Claude)

```typescript
// lib/agent/researcher.ts
// Uses Claude with web_search tool enabled

export async function researchCompany(
  companyName: string,
  roleTitle: string
): Promise<CompanyData> {
  const system = `You are researching a company to help a job candidate. 
Be specific. Use only information you can verify. Return null for fields you cannot find.
Return ONLY valid JSON.`

  const user = `Research this company: ${companyName}
Role the candidate is applying for: ${roleTitle}

Return:
{
  "mission": string | null,
  "product": string | null,
  "size": string | null,
  "stage": string | null,
  "tech_culture": string[],
  "recent_news": string[],
  "values": string[],
  "interview_signals": string[]
}`

  // Claude with web search tool
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    tools: [{ type: 'web_search_20250305', name: 'web_search' }],
    system,
    messages: [{ role: 'user', content: user }]
  })

  // Extract text from response (may include tool_use blocks before final text)
  const textBlock = msg.content.findLast(b => b.type === 'text')
  const raw = (textBlock as { type: 'text'; text: string }).text
  return JSON.parse(raw) as CompanyData
}
```

### 8.4 Phase 1c — Gap Analyser (GPT-4o)

```typescript
// lib/agent/gap-analyser.ts

export async function analyseGaps(
  jd: JDData,
  profile: Profile,
  language: 'en' | 'de'
): Promise<GapData> {
  const system = `You are a senior recruiter identifying gaps between a candidate profile and a JD.
Never fabricate. Only identify real, addressable gaps.
Return ONLY valid JSON.`

  const user = `JD: ${JSON.stringify(jd)}
Profile: ${JSON.stringify(profile)}
Output language: ${language}

Return:
{
  "missing_keywords": string[],
  "undersold_strengths": string[],
  "sections_to_rewrite": ("summary"|"experience"|"skills"|"projects")[],
  "ordering_issues": string[],
  "tone_gap": string | null
}`

  const raw = await callGPT4o(system, user)
  return JSON.parse(raw) as GapData
}
```

### 8.5 Phase 2 — Section Proposer (Claude)

This is the most sensitive call. Claude is used here because recruiter-voice reasoning quality matters.

```typescript
// lib/agent/proposer.ts

export async function proposeChange(
  section: SectionName,
  currentText: string,
  session: SessionContext
): Promise<Proposal> {
  const { jd, company, gaps, tone, language } = session

  const system = `You are a senior recruiter and career coach with 15 years of experience.
You write with authority, warmth, and precision. Never pad. Never use filler phrases.
Never invent experience or skills the candidate does not have.
You speak directly, like a senior colleague.
NEVER say "Certainly!", "Great question!", "Absolutely!", or similar filler.
Output language: ${language === 'de' ? 'German' : 'English'}.
Return ONLY valid JSON.`

  const user = `Rewrite the ${section} section of this CV to better match the target role.

CURRENT TEXT:
${currentText}

JD context: ${JSON.stringify(jd)}
Company context: ${JSON.stringify(company)}
Gap analysis: ${JSON.stringify(gaps)}
Tone: ${tone}

Return:
{
  "before": string,
  "after": string,
  "reasoning": string,
  "impact": "CRITICAL" | "RECOMMENDED" | "POLISH",
  "keywords_added": string[]
}

reasoning must be 1-3 sentences in recruiter voice explaining why this change matters for THIS role at THIS company.
Do not explain what you changed — explain why it matters.`

  const raw = await callClaude(system, user)
  return JSON.parse(raw) as Proposal
}

// Override re-draft — appends user constraint
export async function redraftWithOverride(
  originalProposal: Proposal,
  overrideText: string,
  session: SessionContext
): Promise<Proposal> {
  const { jd, company, gaps, tone, language } = session

  const system = `You are a senior recruiter rewriting a CV section.
The candidate has given you a specific instruction. Honour it exactly.
Do not argue, explain, or offer alternatives. Just honour the instruction.
Output language: ${language === 'de' ? 'German' : 'English'}.
Return ONLY valid JSON.`

  const user = `Original before: ${originalProposal.before}
Your previous draft: ${originalProposal.after}
Candidate instruction: "${overrideText}"

JD: ${JSON.stringify(jd)}
Tone: ${tone}

Rewrite the after section honouring the candidate's instruction exactly.
Return same JSON shape as before.`

  const raw = await callClaude(system, user)
  return JSON.parse(raw) as Proposal
}
```

### 8.6 Phase 3a — CL Question Generator (Claude)

```typescript
// lib/agent/cl-interviewer.ts

export async function generateCLQuestions(session: SessionContext): Promise<string[]> {
  const system = `You are a career coach preparing to write a cover letter.
Generate 2-3 specific questions to surface personal details that will make the letter feel human.
Questions must reference something concrete from the company research.
Bad question: "Why do you want to work here?"
Good question: "You've worked in fintech before — is there a specific moment that made payments infrastructure feel important to you? Stripe's JD mentions 'moving money for the internet' and that's likely to come up."
Return ONLY valid JSON.`

  const user = `Life story: ${JSON.stringify(session.profile.life_story)}
Company: ${JSON.stringify(session.company)}
JD: ${JSON.stringify(session.jd)}
Language: ${session.language}

Return: { "questions": string[] }  (2-3 questions only)`

  const raw = await callClaude(system, user)
  return JSON.parse(raw).questions as string[]
}
```

### 8.7 Phase 3b — Cover Letter Writer (Claude)

```typescript
// lib/agent/cl-writer.ts

export async function writeCoverLetter(session: SessionContext): Promise<string> {
  const forbidden = [
    'passionate', 'leverage', 'synergy', 'dynamic team',
    'fast-paced environment', 'I am writing to express my interest',
    'Sehr geehrte Damen und Herren' // German version
  ]

  const system = `You are a senior career coach writing a cover letter.
Write like a human, not an AI. The letter must feel like the candidate wrote it themselves.
FORBIDDEN words and phrases: ${forbidden.join(', ')}
Never open with the candidate's name or a generic salutation as the first content sentence.
Weave in at least one specific detail from the company research — not generic praise.
Use at least one direct answer from the interview in the body.
Length: exactly 3 paragraphs. No more.
Tone: ${session.tone}
Language: ${session.language === 'de' ? 'German' : 'English'}
Return ONLY valid JSON: { "letter": string }`

  const user = `Life story: ${JSON.stringify(session.profile.life_story)}
Interview answers: ${JSON.stringify(session.cl_interview_answers)}
Company: ${JSON.stringify(session.company)}
JD: ${JSON.stringify(session.jd)}
Agreed CV summary (for consistency): ${JSON.stringify(session.agreed_changes)}`

  const raw = await callClaude(system, user)
  return JSON.parse(raw).letter as string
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
  language: 'en' | 'de'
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

### 11.2 LaTeX filler (GPT-4o)

```typescript
// lib/pdf/latex-filler.ts

export async function fillLatexTemplate(
  templateName: string,
  agreedChanges: AgreedChange[],
  profile: Profile,
  language: 'en' | 'de'
): Promise<string> {
  const template = fs.readFileSync(`templates/${templateName}.tex`, 'utf8')

  const system = `You are filling a LaTeX CV template. Rules:
1. Use ONLY content from agreed_changes for sections that were negotiated.
2. Use profile data for sections not negotiated.
3. Escape ALL LaTeX special characters: & % $ # _ { } ~ ^ \\
4. Return the complete .tex file as a string. No markdown. No explanation.
5. Language: ${language === 'de' ? 'German' : 'English'}`

  const user = `Template:
${template}

Agreed changes: ${JSON.stringify(agreedChanges)}
Profile: ${JSON.stringify(profile)}`

  return await callGPT4o(system, user)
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

## 14. i18n — English + German

### 14.1 Strategy

- **Agent output language** (CV text, cover letter text, reasoning) is controlled by `output_language` stored per application. Passed as a parameter to every LLM call.
- **UI language** is controlled by Next.js `next-intl` with a `[locale]` route segment.
- These are independent — a German user can generate an English CV.

### 14.2 Setup

```bash
npm install next-intl
```

```
app/
├── [locale]/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── (auth)/...
│   └── (app)/...
messages/
├── en.json
└── de.json
```

```json
// messages/en.json (excerpt)
{
  "agent": {
    "brief_title": "Here's what I found",
    "tone_question": "How do you want this CV to read?",
    "tone_formal": "Formal",
    "tone_conversational": "Conversational",
    "tone_technical": "Technical",
    "accept": "Use this",
    "reject": "Keep original",
    "override_placeholder": "Tell me what to do differently...",
    "credits_remaining": "{count} free generations remaining this month"
  }
}
```

```json
// messages/de.json (excerpt)
{
  "agent": {
    "brief_title": "Das habe ich herausgefunden",
    "tone_question": "Wie soll der Lebenslauf klingen?",
    "tone_formal": "Formell",
    "tone_conversational": "Persönlich",
    "tone_technical": "Technisch",
    "accept": "Übernehmen",
    "reject": "Original behalten",
    "override_placeholder": "Sag mir, was ich anders machen soll...",
    "credits_remaining": "{count} kostenlose Generierungen diesen Monat"
  }
}
```

### 14.3 Language passed to LLMs

Every LLM call receives `language: 'en' | 'de'` and the system prompt instructs accordingly:

```
Output language: ${language === 'de' ? 'German' : 'English'}
```

This means both the CV text and the agent's recruiter-voice reasoning are in the selected language.

---

## 15. LLM Routing — Claude vs GPT-4o

```typescript
// lib/llm/router.ts

type Task =
  | 'jd_parse'         // structured extraction → GPT-4o (better JSON mode)
  | 'company_research' // web search + synthesis → Claude (web search tool)
  | 'gap_analysis'     // structured extraction → GPT-4o
  | 'cv_propose'       // recruiter voice rewrite → Claude (better prose quality)
  | 'cv_override'      // rewrite with constraint → Claude
  | 'cl_questions'     // question generation → Claude
  | 'cl_write'         // cover letter prose → Claude (most critical quality task)
  | 'latex_fill'       // template population → GPT-4o (reliable structured output)

export const TASK_LLM: Record<Task, 'claude' | 'gpt4o'> = {
  jd_parse:         'gpt4o',
  company_research: 'claude',
  gap_analysis:     'gpt4o',
  cv_propose:       'claude',
  cv_override:      'claude',
  cl_questions:     'claude',
  cl_write:         'claude',
  latex_fill:       'gpt4o'
}
```

**Why this split:**

- GPT-4o's `json_object` response mode guarantees valid JSON with no preamble — ideal for structured extraction tasks where the output feeds directly into code.
- Claude produces noticeably better prose at recruiter voice quality — the proposal reasoning and cover letter are the two places users will feel the difference most.
- Claude has native web search tool support needed for company research.

---

## 16. Data Flow — End to End

This is the complete request sequence for one full application session.

```
USER                    BROWSER                  API                   EXTERNAL
────                    ───────                  ───                   ────────

1. Submits JD
                        POST /api/agent/start
                                                 Create application (Supabase)
                                                 Create session (Redis)
                                                 parseJD() ──────────────────> GPT-4o
                                                 researchCompany() ──────────> Claude + web
                                                 analyseGaps()  ─────────────> GPT-4o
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
                                                 proposeChange() ────────────> Claude
                                                 Write proposal (Supabase)
                        ← proposal card

   User responds
                        POST /api/agent/respond
                                                 accept → lock change, advance index
                                                 reject → note, advance index
                                                 override → redraftWithOverride() → Claude
                                                           → return new proposal

   [repeat until all sections done]
                                                 state: NEGOTIATION_SUMMARY

6. Summary confirmed
                        POST /api/agent/cl-gate
   User: yes CL                                  state: CL_INTERVIEW

7. CL questions
                        POST /api/agent/cl-interview (get questions)
                                                 generateCLQuestions() ──────> Claude
                        ← 2-3 questions

   User answers
                        POST /api/agent/cl-interview (submit answers)
                                                 Store answers, state: CL_DRAFTING

8. CL draft
                        POST /api/agent/cl-draft
                                                 writeCoverLetter() ─────────> Claude
                        ← cover letter text

   User approves (or overrides once)
                        POST /api/agent/cl-respond
                                                 state: GENERATING

9. Generate
                        POST /api/generate
                                                 Check credits
                                                 fillLatexTemplate() ────────> GPT-4o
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

## 17. Error Handling

### 17.1 LLM failures

All LLM calls are wrapped in a retry helper with exponential backoff:

```typescript
// lib/llm/retry.ts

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

// JSON parse failures — if the LLM returns malformed JSON, retry once
export function safeParseJSON<T>(raw: string): T {
  try {
    return JSON.parse(raw)
  } catch {
    // Strip markdown code fences if the model wrapped the response
    const cleaned = raw.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim()
    return JSON.parse(cleaned)
  }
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

## 18. Vercel Deployment Config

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

---

## 19. Build Order and Milestones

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

### Sprint 7 — German language (week 9)
- [ ] `next-intl` setup with `[locale]` routes
- [ ] `en.json` and `de.json` message files
- [ ] Language picker in UI
- [ ] Test all LLM calls with `language: 'de'`

### Sprint 8 — Polish and hardening (week 10)
- [ ] Error handling across all API routes
- [ ] Session expiry recovery flow
- [ ] PDF compile retry UI
- [ ] Retry helper on all LLM calls
- [ ] Vercel deployment + environment variable setup
- [ ] End-to-end test with real users

---

*CVCraft Technical Spec v1.0 — last updated April 2026*
