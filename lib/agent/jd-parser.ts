import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiPro } from '@/lib/ai/gemini'
import { type JDData } from '@/lib/types'

const JDSchema = z.object({
  role_title:       z.string(),
  company_name:     z.string(),
  seniority:        z.enum(['junior', 'mid', 'senior', 'lead', 'principal', 'unknown']),
  employment_type:  z.string(),
  required_skills:  z.array(z.string()),
  preferred_skills: z.array(z.string()),
  responsibilities: z.array(z.string()),
  culture_signals:  z.array(z.string()),
  tech_stack:       z.array(z.string()),
  years_required:   z.number().nullable(),
  domain:           z.string(),
  tone:             z.enum(['formal', 'startup', 'technical', 'mixed']),
  location:         z.string().nullable(),
  remote:           z.boolean().nullable(),
})

export async function parseJD(jdText: string): Promise<JDData> {
  const { object } = await generateObject({
    model: geminiPro,
    schema: JDSchema,
    system: `You are a senior technical recruiter. Extract structured data from the job description.
Match the language of the job description exactly — do not translate.
Be precise: only list skills and requirements explicitly stated or strongly implied.`,
    prompt: `Job description:\n${jdText}`,
  })

  return object
}
