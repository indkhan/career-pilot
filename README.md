# AICVCL Studio

Local-first AI job application studio built with Next.js, Gemini, Tailwind, and a responsive chat-driven workflow for CVs, cover letters, and application emails.

## Stack
- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- next-themes
- AI SDK 6 with `@ai-sdk/google`
- Dexie for IndexedDB persistence

## Core Flow
1. Go to `/profile`.
2. Add your Google AI Studio Gemini API key.
3. Upload or paste your base CV LaTeX.
4. Parse the CV into structured profile fields.
5. Add extra files and free-text notes.
6. Start an application from `/`.
7. Discuss CV changes in chat, approve the brief, generate previews, then generate LaTeX and PDFs.

## Development
```bash
npm install
npm run dev
```

## Verification
```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Notes
- Data is stored in the browser via IndexedDB.
- The base CV remains unchanged; each application stores its own generated variant.
- Free PDF compilation is routed through `latexonline.cc`.
- Additional implementation rationale is documented in [engineer.md](./engineer.md).
