export type WorkflowPhase =
  | 'idle'
  | 'jd_input'
  | 'cv_chat'
  | 'cv_generating'
  | 'cv_done'
  | 'cl_chat'
  | 'cl_generating'
  | 'cl_done'
  | 'email_chat'
  | 'email_done'
  | 'complete'

export interface DocumentToggles {
  cv: boolean
  coverLetter: boolean
  email: boolean
}

export interface GeneratedDocuments {
  cvLatex: string | null
  cvPdfUrl: string | null
  coverLetterLatex: string | null
  coverLetterPdfUrl: string | null
  emailText: string | null
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  isStreaming?: boolean
}

export interface Application {
  id: string
  companyName: string
  roleName: string
  jobDescription: string
  status: 'draft' | 'applied' | 'interviewing' | 'rejected' | 'offer'
  phase: WorkflowPhase
  toggles: DocumentToggles
  messages: ChatMessage[]
  documents: GeneratedDocuments
  createdAt: string
  updatedAt: string
}

export interface PersonalInfo {
  name: string
  email: string
  phone: string
  location: string
  linkedin: string
  github: string
  website: string
}

export interface WorkExperience {
  id: string
  company: string
  role: string
  startDate: string
  endDate: string
  current: boolean
  bullets: string[]
}

export interface Education {
  id: string
  institution: string
  degree: string
  field: string
  startDate: string
  endDate: string
  grade: string
}

export interface Project {
  id: string
  name: string
  description: string
  technologies: string[]
  url: string
}

export interface ExtraDocument {
  id: string
  name: string
  text: string
  uploadedAt: string
}

export interface AIPrompts {
  cvAnalysis: string
  coverLetter: string
  emailDraft: string
}

export interface Profile {
  personalInfo: PersonalInfo
  cvRawText: string
  cvLatexSource: string
  workExperience: WorkExperience[]
  education: Education[]
  skills: string[]
  projects: Project[]
  extraDocuments: ExtraDocument[]
  coverLetterPreferences: string
  aiPrompts: AIPrompts
}
