import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiFlash } from '@/lib/ai/gemini'
import { runResearchAgent } from '@/lib/ai/agents'
import { type CompanyData } from '@/lib/types'

const CompanySchema = z.object({
  mission:           z.string().nullable(),
  product:           z.string().nullable(),
  size:              z.string().nullable(),
  stage:             z.string().nullable(),
  tech_culture:      z.array(z.string()),
  recent_news:       z.array(z.string()),
  values:            z.array(z.string()),
  interview_signals: z.array(z.string()),
})

export async function researchCompany(
  companyName: string,
  roleTitle: string
): Promise<CompanyData> {
  // Step 1: run agentic web search
  const researchText = await runResearchAgent(
    `Research "${companyName}". Role being applied for: "${roleTitle}".
Find: company mission and product, company size and funding stage, engineering culture and tech stack,
recent news and announcements (last 6 months), company values,
and signals about what they look for in candidates (from job posts, engineering blog, interviews).`
  )

  // Step 2: structure the free-text result with geminiFlash + generateObject
  const { object } = await generateObject({
    model: geminiFlash,
    schema: CompanySchema,
    system: 'Extract structured company intelligence from the research text. Be concise and factual. Use null if information is not available.',
    prompt: `Research results about ${companyName}:\n\n${researchText}`,
  })

  return object
}
