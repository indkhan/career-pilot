import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiFlash } from '@/lib/ai/gemini'
import { type JDData, type Profile, type GapData } from '@/lib/types'

const GapSchema = z.object({
  missing_keywords:    z.array(z.string()),
  undersold_strengths: z.array(z.string()),
  sections_to_rewrite: z.array(
    z.enum(['summary', 'experience', 'skills', 'projects'])
  ),
  ordering_issues:     z.array(z.string()),
  tone_gap:            z.string().nullable(),
})

export async function analyseGaps(
  jd: JDData,
  profile: Profile,
  cvLanguage: string
): Promise<GapData> {
  const { object } = await generateObject({
    model: geminiFlash,
    schema: GapSchema,
    system: `You are a senior recruiter identifying gaps between a candidate profile and a job description.
Never fabricate. Only identify real, addressable gaps.
Use the language specified for the CV output: ${cvLanguage}.`,
    prompt: `Job description data:\n${JSON.stringify(jd, null, 2)}

Candidate profile:\n${JSON.stringify({
  experience: profile.experience,
  skills: profile.skills,
  education: profile.education,
  projects: profile.projects,
  languages: profile.languages,
}, null, 2)}`,
  })

  return object
}
