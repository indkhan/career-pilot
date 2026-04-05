import { google } from '@ai-sdk/google'

// Complex tasks: prose generation, multi-step reasoning, tool use
export const geminiPro = google('gemini-3.1-pro-preview')

// Fast structured tasks: extraction, classification, template fill
export const geminiFlash = google('gemini-3-flash-preview')

// Env var read automatically by @ai-sdk/google: GOOGLE_GENERATIVE_AI_API_KEY
