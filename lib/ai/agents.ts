import { generateText, stepCountIs, type Tool } from 'ai'
import { geminiPro } from './gemini'
import { webSearchTool } from './tools'

// Research agent: runs a multi-step tool loop to gather company intelligence.
// Uses generateText with stopWhen (ai@6 equivalent of maxSteps).

export async function runResearchAgent(prompt: string): Promise<string> {
  const result = await generateText({
    model: geminiPro,
    tools: { webSearch: webSearchTool as unknown as Tool },
    stopWhen: stepCountIs(5),  // prevents runaway loops; research completes in 2-3 steps
    system: `You are researching a company to help a job candidate prepare their application.
Use the webSearch tool to find accurate, up-to-date information.
Focus on: company mission, product, culture, tech stack, recent news, and what they look for in candidates.
Be thorough but concise. Do not make up information.`,
    prompt,
  })

  return result.text
}
