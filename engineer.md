# Engineer Notes

## What Was Built
- A fresh `Next.js 16` app using the App Router, `TypeScript`, `React 19`, `Tailwind CSS v4`, `next-themes`, and a lightweight shadcn-style component layer.
- A local-first workflow with IndexedDB persistence for:
  - provider-specific API keys, active model provider, selected model, and prompt templates
  - structured profile data and the canonical base CV LaTeX
  - extra uploaded documents plus free-text notes
  - application drafts, chat history, approved briefs, and generated artifacts
- Profile setup and editing at `/profile`.
- Dashboard and draft creation at `/`.
- Per-application chat-first generation workspace at `/applications/[id]` with one conversation thread, inline action cards, and in-thread artifact review.
- Provider-backed API routes for Google AI Studio and Groq:
  - key validation
  - CV profile parsing
  - stage-aware application chat with structured transitions
  - CV preview generation
  - CV LaTeX generation
  - cover-letter preview generation
  - cover-letter LaTeX generation
  - email generation
  - LaTeX repair
  - free PDF compilation through `latexonline.cc`

## Why It Was Built This Way
- The app is local-first because the requested v1 scope explicitly avoided auth and cloud sync.
- The base CV is stored separately from generated CV variants so the canonical source remains untouched across applications.
- The workflow is preview-first because it is safer for hiring documents:
  - discuss in chat
  - lock the brief
  - generate plain text
  - only then generate LaTeX and PDF
- The application workspace was redesigned into a single chat-first thread because the earlier split layout made the real workflow feel fragmented. The current UI keeps discussion, approvals, previews, and downloads in one place so the sequence feels more like ChatGPT and less like a dashboard with separate panels.
- The CV LaTeX pipeline was moved toward a Vercel-safe backend flow: one CV generation route now generates LaTeX, sanitizes it, compiles it, attempts one constrained repair pass if needed, and returns structured diagnostics instead of forcing the browser to orchestrate long-running retries.
- The chat layer was upgraded to a stage-aware prompt contract because broad conversational prompts were not reliable enough at deciding when discussion was done and when the UI should expose the next action.
- Structured workflow transitions are model-driven through tool calls so the frontend no longer has to guess from vague natural-language phrases like “looks good” or “ready now”.
- Provider keys are stored only in local browser storage and sent per request to server routes instead of being stored server-side.
- A compile adapter route is used instead of calling `latexonline.cc` directly from the browser so the frontend has one internal integration point and can be swapped later.
- The PDF preview behavior matches the requested device split:
  - desktop/tablet: popup dialog
  - mobile: full-screen dialog layout

## How The Main Pieces Work
- `src/lib/storage.ts`
  - wraps Dexie live queries for settings, profile, and applications.
- `src/lib/client-api.ts`
  - centralizes all browser-to-route calls for provider operations, model loading, and LaTeX compilation.
- `src/lib/ai/prompts.ts`
  - builds the stable prompt context, stage-specific guardrails, compact extra-doc summaries, allowed transition tools, and generation prompts.
- `src/lib/latex.ts`
  - sanitizes model output, performs LaTeX prechecks, and wraps the upstream compiler with structured success/failure results.
- `src/lib/workflow.ts`
  - normalizes old drafts/settings and defines workflow-stage helpers plus stage advancement rules.
- `src/app/api/ai/*`
  - server routes that create a per-request Google or Groq provider instance using the user’s active key.
- `src/app/api/ai/application-chat/route.ts`
  - uses AI SDK tool-calling to return natural assistant text plus a machine-readable transition when a stage is complete.
- `src/app/api/ai/generate-cv-latex/route.ts`
  - performs generate -> compile -> repair -> compile in one request and returns PDF-ready output or structured compile failure data.
- `src/components/profile/profile-editor.tsx`
  - handles onboarding, CV parsing, extra docs, prompt templates, and export/import.
- `src/components/application/application-workspace.tsx`
  - coordinates chat replies, pending stage transitions, inline preview editing, LaTeX generation, compile/repair, ordered stage progression, and chat-thread rendering.

## Tradeoffs
- `latexonline.cc` keeps v1 free, but it is still a third-party dependency and receives final LaTeX content during compilation.
- Long-running provider routes are now capped with explicit app-side timeouts because the app is intended for Vercel and cannot rely on uncontrolled multi-minute repair loops.
- The approved brief remains internal persisted state rather than a separate always-visible editor in the application page.
- The theme toggle is implemented through `next-themes`; the persisted `settings.theme` model exists for future deeper synchronization but is not yet the primary source of truth.
- Extra document parsing is implemented client-side. It is lightweight and private, but extraction quality depends on the uploaded file format.
- Preview edits are stored separately from the generated preview text so users can tweak drafts safely before committing them to PDF generation.

## Verification
- `npm run typecheck`
- `npm run lint`
- `npm run build`

## Follow-Up Work
- Add richer automated tests for the workspace flows and route handlers.
- Add stronger diff views between the base CV and generated variant.
- Add optional cloud sync/auth if the product moves beyond single-user local-first usage.
