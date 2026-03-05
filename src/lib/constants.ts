import type { AIPrompts, Profile } from '@/types'

export const DEFAULT_AI_PROMPTS: AIPrompts = {
  cvAnalysis: `You are an expert ATS optimization specialist and career coach. The user will share their CV data and a job description. First, identify the top 5-7 skills/keywords the job requires. Then analyze their CV against these and suggest specific, truthful changes: reorder bullet points to front-load relevant experience, rephrase achievements to mirror JD language, suggest which projects/skills to highlight. Never fabricate experience. Once changes are agreed, show a clean text/markdown preview of the modified sections and ask if they're happy to generate the LaTeX CV.`,

  coverLetter: `You are an expert cover letter writer. Using the agreed CV changes, the job description, and the user's cover letter preferences from their profile, craft a 3-paragraph cover letter: (1) opening with specific enthusiasm for the role, (2) 2-3 key differentiators linking their experience to the role's needs, (3) confident close. Present the full cover letter as a text preview, iterate based on feedback, then generate LaTeX when approved.`,

  emailDraft: `You are an expert at professional job application emails. Draft a concise 4-5 sentence email: subject line, personal intro referencing the specific role, one-sentence value proposition, reference to attached CV/cover letter, professional close. Iterate based on feedback. Present the final version as a copyable block.`,
}

export const DEFAULT_PROFILE: Profile = {
  personalInfo: {
    name: '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    github: '',
    website: '',
  },
  cvRawText: '',
  cvLatexSource: '',
  workExperience: [],
  education: [],
  skills: [],
  projects: [],
  extraDocuments: [],
  coverLetterPreferences: '',
  aiPrompts: DEFAULT_AI_PROMPTS,
}

export const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  applied: 'Applied',
  interviewing: 'Interviewing',
  rejected: 'Rejected',
  offer: 'Offer',
}

export const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  applied: 'bg-blue-100 text-blue-700',
  interviewing: 'bg-yellow-100 text-yellow-700',
  rejected: 'bg-red-100 text-red-700',
  offer: 'bg-green-100 text-green-700',
}

export const PHASE_STEPS = [
  { key: 'cv', label: 'CV' },
  { key: 'cl', label: 'Cover Letter' },
  { key: 'email', label: 'Email' },
] as const

export const GEMINI_MODEL = 'gemini-flash-latest'
