import { NextRequest, NextResponse } from 'next/server'
import { generateObject } from 'ai'
import { z } from 'zod'
import { geminiFlash } from '@/lib/ai/gemini'

// Schema mirrors OnboardingForm's FormData shape (all optional — extraction may be partial)
const ExtractedCVSchema = z.object({
  full_name:     z.string().default(''),
  email:         z.string().default(''),
  phone:         z.string().default(''),
  location:      z.string().default(''),
  linkedin_url:  z.string().default(''),
  github_url:    z.string().default(''),
  portfolio_url: z.string().default(''),

  education: z.array(z.object({
    degree:      z.string(),
    institution: z.string(),
    year:        z.string(),
    grade:       z.string().default(''),
  })).default([]),

  experience: z.array(z.object({
    title:      z.string(),
    company:    z.string(),
    start_date: z.string(),
    end_date:   z.string(),
    bullets:    z.string(), // newline-separated bullet points
  })).default([]),

  skills_technical: z.string().default(''), // comma-separated
  skills_soft:      z.string().default(''), // comma-separated
  skills_tools:     z.string().default(''), // comma-separated

  languages: z.array(z.object({
    name:        z.string(),
    proficiency: z.enum(['Native', 'Fluent', 'Advanced', 'Intermediate', 'Basic']).default('Fluent'),
  })).default([]),

  projects: z.array(z.object({
    name:        z.string(),
    description: z.string(),
    link:        z.string().default(''),
    stack:       z.string().default(''), // comma-separated
  })).default([]),

  publications: z.array(z.object({
    title: z.string(),
    venue: z.string(),
    year:  z.string(),
  })).default([]),

  certifications: z.array(z.object({
    name:   z.string(),
    issuer: z.string(),
    year:   z.string(),
  })).default([]),

  extras: z.string().default(''), // newline-separated
})

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file || file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'Please upload a PDF file' }, { status: 400 })
    }

    const buffer = await file.arrayBuffer()
    const base64 = Buffer.from(buffer).toString('base64')

    const { object } = await generateObject({
      model: geminiFlash,
      schema: ExtractedCVSchema,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'file',
              data: base64,
              mediaType: 'application/pdf',
            },
            {
              type: 'text',
              text: `Extract all CV/resume data from this PDF into the provided schema.

Rules:
- experience.bullets: join all bullet points for each role with newlines (\\n), one bullet per line
- skills_technical: comma-separated list of technical/programming skills
- skills_soft: comma-separated list of interpersonal/soft skills
- skills_tools: comma-separated list of tools, platforms, software
- projects.stack: comma-separated list of technologies used
- extras: newline-separated list of any other relevant info (volunteer work, awards, hobbies, etc.)
- For proficiency, map to one of: Native, Fluent, Advanced, Intermediate, Basic
- Leave fields empty string or empty array if the information is not present in the CV
- Do not invent or assume any information not explicitly in the CV`,
            },
          ],
        },
      ],
    })

    return NextResponse.json(object)
  } catch (err) {
    console.error('[cv-parse]', err)
    return NextResponse.json({ error: 'Failed to parse CV' }, { status: 500 })
  }
}
