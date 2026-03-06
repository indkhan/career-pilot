export type ThemeMode = "system" | "light" | "dark";

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  address: string;
  linkedin: string;
  github: string;
  website: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  highlights: string[];
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  graduation: string;
}

export interface ProjectEntry {
  id: string;
  name: string;
  description: string;
  techStack: string[];
  impact: string;
  link: string;
}

export interface ExtraFile {
  id: string;
  name: string;
  mimeType: string;
  text: string;
  uploadedAt: string;
}

export interface PromptTemplates {
  profileParsing: string;
  jobAnalysis: string;
  cvChat: string;
  cvPreview: string;
  cvLatex: string;
  coverLetterPreview: string;
  coverLetterLatex: string;
  emailDraft: string;
  latexRepair: string;
}

export interface Settings {
  id: "settings";
  geminiApiKey: string;
  theme: ThemeMode;
  defaultModel: string;
  promptTemplates: PromptTemplates;
}

export interface Profile {
  id: "profile";
  personalInfo: PersonalInfo;
  summary: string;
  skills: string[];
  experience: ExperienceEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  baseCvLatex: string;
  cvPlainText: string;
  extraFiles: ExtraFile[];
  extraNotes: string;
  coverLetterPreferences: string;
  updatedAt: string;
}

export interface ApplicationToggles {
  cv: boolean;
  coverLetter: boolean;
  email: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ApprovedBrief {
  emphasis: string[];
  projects: string[];
  motivations: string;
  tone: string;
  exclusions: string;
  emailNotes: string;
}

export interface ApplicationArtifacts {
  cvPreviewText: string;
  cvLatex: string;
  cvPdfBase64: string;
  cvCompileError: string;
  coverLetterPreviewText: string;
  coverLetterLatex: string;
  coverLetterPdfBase64: string;
  coverLetterCompileError: string;
  emailText: string;
}

export interface ApplicationDraft {
  id: string;
  companyName: string;
  roleTitle: string;
  jobDescription: string;
  toggles: ApplicationToggles;
  messages: ChatMessage[];
  approvedBrief: ApprovedBrief;
  artifacts: ApplicationArtifacts;
  status: "draft" | "ready";
  createdAt: string;
  updatedAt: string;
}

export interface AppExport {
  settings: Settings;
  profile: Profile;
  applications: ApplicationDraft[];
  exportedAt: string;
}
