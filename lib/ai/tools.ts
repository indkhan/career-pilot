import { type Tool } from 'ai'
import { z } from 'zod'

type SearchInput = { query: string }
type SearchOutput = { results: { title: string; snippet: string; url: string }[] }

// Web search tool for company research.
// Uses Google Custom Search or a search API configured via env.
// Falls back to a no-op stub if SEARCH_API_KEY is not set (useful for local dev).
export const webSearchTool = {
  description: 'Search the web for current information about a company or topic',
  parameters: z.object({
    query: z.string().describe('The search query'),
  }),
  execute: async ({ query }: SearchInput): Promise<SearchOutput> => {
    const apiKey = process.env.SEARCH_API_KEY
    const cx = process.env.SEARCH_ENGINE_ID

    if (!apiKey || !cx) {
      // Stub response for local dev without a search API key
      console.warn('[webSearchTool] No SEARCH_API_KEY — returning stub response')
      return {
        results: [
          {
            title: 'Stub result',
            snippet: `No search results available. SEARCH_API_KEY not configured. Query was: "${query}"`,
            url: '',
          },
        ],
      }
    }

    const url = new URL('https://www.googleapis.com/customsearch/v1')
    url.searchParams.set('key', apiKey)
    url.searchParams.set('cx', cx)
    url.searchParams.set('q', query)
    url.searchParams.set('num', '5')

    const res = await fetch(url.toString())
    if (!res.ok) {
      throw new Error(`Search API error: ${res.status} ${res.statusText}`)
    }

    const data = await res.json()
    const results = (data.items ?? []).map((item: { title: string; snippet: string; link: string }) => ({
      title: item.title,
      snippet: item.snippet,
      url: item.link,
    }))

    return { results }
  },
}
