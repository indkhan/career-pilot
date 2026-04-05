import { google } from '@ai-sdk/google'

// Complex tasks: prose generation, multi-step reasoning, tool use
export const geminiPro = google('gemini-2.5-pro-preview-06-05')

// Fast structured tasks: extraction, classification, template fill
export const geminiFlash = google('gemini-2.0-flash')

// Env var read automatically by @ai-sdk/google: GOOGLE_GENERATIVE_AI_API_KEY
