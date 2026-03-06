# Engineer Notes

## What Was Built
- A fresh `Next.js 16` app using the App Router, `TypeScript`, `React 19`, `Tailwind CSS v4`, `next-themes`, and a lightweight shadcn-style component layer.
- A local-first workflow with IndexedDB persistence for:
  - Gemini API key and prompt templates
  - structured profile data and the canonical base CV LaTeX
  - extra uploaded documents plus free-text notes
  - application drafts, chat history, approved briefs, and generated artifacts
- Profile setup and editing at `/profile`.
- Dashboard and draft creation at `/`.
- Per-application chat + brief + document generation workspace at `/applications/[id]`.
- Gemini-backed API routes for:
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
- The chat layer was upgraded to a stage-aware prompt contract because broad conversational prompts were not reliable enough at deciding when discussion was done and when the UI should expose the next action.
- Structured workflow transitions are model-driven through tool calls so the frontend no longer has to guess from vague natural-language phrases like “looks good” or “ready now”.
- The Gemini API key is accepted from Google AI Studio and sent per request to server routes instead of being stored server-side.
- A compile adapter route is used instead of calling `latexonline.cc` directly from the browser so the frontend has one internal integration point and can be swapped later.
- The PDF preview behavior matches the requested device split:
  - desktop/tablet: popup dialog
  - mobile: full-screen dialog layout

## How The Main Pieces Work
- `src/lib/storage.ts`
  - wraps Dexie live queries for settings, profile, and applications.
- `src/lib/client-api.ts`
  - centralizes all browser-to-route calls for Gemini operations and LaTeX compilation.
- `src/lib/ai/prompts.ts`
  - builds the stable prompt context, stage-specific guardrails, allowed transition tools, and generation prompts.
- `src/lib/workflow.ts`
  - normalizes old drafts/settings and defines workflow-stage helpers plus stage advancement rules.
- `src/app/api/ai/*`
  - server routes that create a per-request Google provider instance using the user’s Gemini key.
- `src/app/api/ai/application-chat/route.ts`
  - uses AI SDK tool-calling to return natural assistant text plus a machine-readable transition when a stage is complete.
- `src/components/profile/profile-editor.tsx`
  - handles onboarding, CV parsing, extra docs, prompt templates, and export/import.
- `src/components/application/application-workspace.tsx`
  - coordinates chat replies, pending stage transitions, preview generation, LaTeX generation, compile/repair, and ordered stage progression.

## Tradeoffs
- `latexonline.cc` keeps v1 free, but it is still a third-party dependency and receives final LaTeX content during compilation.
- The approved brief is still a manual editor rather than a fully auto-synced agent memory.
- The theme toggle is implemented through `next-themes`; the persisted `settings.theme` model exists for future deeper synchronization but is not yet the primary source of truth.
- Extra document parsing is implemented client-side. It is lightweight and private, but extraction quality depends on the uploaded file format.
- The current application page still uses the earlier split UI. The prompt/workflow contract is now stronger, but the full ChatGPT-style single-thread redesign remains a separate UI task.

## Verification
- `npm run typecheck`
- `npm run lint`
- `npm run build`

## Follow-Up Work
- Add richer automated tests for the workspace flows and route handlers.
- Add stronger diff views between the base CV and generated variant.
- Add optional cloud sync/auth if the product moves beyond single-user local-first usage.
