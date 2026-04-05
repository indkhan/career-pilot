// ─── Profile ───────────────────────────────────────────────────────────────

export interface Education {
  degree: string
  institution: string
  year: string
  grade?: string
}

export interface Experience {
  title: string
  company: string
  start_date: string
  end_date: string
  bullets: string[]
}

export interface SkillGroup {
  category: string   // e.g. 'technical' | 'soft' | 'tools'
  items: string[]
}

export interface Language {
  name: string
  proficiency: string  // e.g. 'Native' | 'Fluent' | 'Intermediate'
}

export interface Project {
  name: string
  description: string
  link?: string
  stack: string[]
}

export interface Publication {
  title: string
  venue: string
  year: string
}

export interface Certification {
  name: string
  issuer: string
  year: string
}

export interface LifeStory {
  origin: string
  motivation: string
  turning_points: string[]
  values: string[]
  proudest_moment: string
  working_style: string
}

export interface Profile {
  id: string
  created_at: string
  updated_at: string
  full_name: string
  email: string
  phone?: string
  location?: string
  linkedin_url?: string
  github_url?: string
  portfolio_url?: string
  education: Education[]
  experience: Experience[]
  skills: SkillGroup[]
  languages: Language[]
  projects: Project[]
  publications: Publication[]
  conferences: Publication[]
  certifications: Certification[]
  extras: string[]
  life_story: LifeStory
  generation_credits: number
  credits_reset_at: string
}

// ─── Application ───────────────────────────────────────────────────────────

export type ApplicationStatus =
  | 'created'
  | 'briefing'
  | 'negotiating'
  | 'generating'
  | 'done'
  | 'error'

export interface Application {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  job_title?: string
  company_name?: string
  job_description?: string
  jd_file_path?: string
  jd_parsed?: JDData
  company_data?: CompanyData
  gap_analysis?: GapData
  agreed_changes?: AgreedChange[]
  tone?: 'formal' | 'conversational' | 'technical'
  cv_language?: string
  cl_language?: string
  cv_pdf_path?: string
  cl_pdf_path?: string
  cv_latex?: string
  cl_text?: string
  status: ApplicationStatus
  error_message?: string
  credit_used: boolean
}

// ─── Agent outputs ─────────────────────────────────────────────────────────

export interface JDData {
  role_title: string
  company_name: string
  seniority: 'junior' | 'mid' | 'senior' | 'lead' | 'principal' | 'unknown'
  employment_type: string
  required_skills: string[]
  preferred_skills: string[]
  responsibilities: string[]
  culture_signals: string[]
  tech_stack: string[]
  years_required: number | null
  domain: string
  tone: 'formal' | 'startup' | 'technical' | 'mixed'
  location: string | null
  remote: boolean | null
}

export interface CompanyData {
  mission: string | null
  product: string | null
  size: string | null
  stage: string | null
  tech_culture: string[]
  recent_news: string[]
  values: string[]
  interview_signals: string[]
}

export interface GapData {
  missing_keywords: string[]
  undersold_strengths: string[]
  sections_to_rewrite: ('summary' | 'experience' | 'skills' | 'projects')[]
  ordering_issues: string[]
  tone_gap: string | null
}

export type SectionName = 'summary' | 'experience' | 'skills' | 'projects'
export type ImpactLevel = 'CRITICAL' | 'RECOMMENDED' | 'POLISH'

export interface AgreedChange {
  section: SectionName
  final_text: string
  impact: ImpactLevel
}

// ─── Session (Redis) ────────────────────────────────────────────────────────

export type SessionPhase =
  | 'CREATED'
  | 'BRIEFING'
  | 'TONE_SELECTION'
  | 'NEGOTIATING'
  | 'NEGOTIATION_SUMMARY'
  | 'GENERATING'
  | 'CL_INTERVIEW'
  | 'CL_DRAFTING'
  | 'CL_REVIEW'
  | 'DONE'
  | 'ERROR'

export interface SessionState {
  sessionId: string
  applicationId: string
  userId: string
  phase: SessionPhase
  cvLanguage: string
  clLanguage: string
  jd: JDData | null
  company: CompanyData | null
  gaps: GapData | null
  tone: 'formal' | 'conversational' | 'technical' | null
  current_section_index: number
  agreed_changes: AgreedChange[]
  events: StreamEvent[]
}

// ─── SSE ───────────────────────────────────────────────────────────────────

export type StreamPhase =
  | 'parsing'
  | 'researching'
  | 'analysing'
  | 'proposing'
  | 'generating_latex'
  | 'compiling_pdf'
  | 'done'
  | 'error'

export interface StreamEvent {
  phase: StreamPhase
  message: string
  progress?: number  // 0–100
}
