import type {
  ApplicationArtifacts,
  ApplicationDraft,
  ApprovedBrief,
  Profile,
  PromptTemplates,
  Settings,
} from "@/lib/types";

const promptTemplates: PromptTemplates = {
  profileParsing:
    "Extract structured profile data from the provided LaTeX CV. Preserve the user's facts. If a field is unclear, return an empty string instead of inventing content.",
  jobAnalysis:
    "Analyze the job description against the candidate profile. Identify the strongest matches, gaps, ATS keywords, and concrete CV changes. Be specific and pragmatic.",
  cvChat:
    "You are collaborating on a job application. Discuss only evidence-based CV improvements, project emphasis, missing keywords, and concise positioning suggestions.",
  cvPreview:
    "Create a job-specific CV preview in plain text. Keep it concise, achievement-driven, and consistent with the user's existing background. Do not invent employers or metrics.",
  cvLatex:
    "Adapt the user's base CV LaTeX into a job-specific variant. Keep the overall structure and formatting coherent, preserve existing macros if possible, and only change content needed for this application.",
  coverLetterPreview:
    "Create a concise cover letter preview in plain text using the profile, approved brief, and job description. Keep it specific to the company and role.",
  coverLetterLatex:
    "Generate LaTeX for a professional cover letter using the provided template and variables. Return valid compilable LaTeX only.",
  emailDraft:
    "Draft a concise job application email with a subject line, greeting, brief value proposition, and polite close.",
  latexRepair:
    "You are fixing invalid LaTeX. Make the smallest possible correction needed to compile, keeping the content and formatting intent intact.",
};

export const defaultSettings: Settings = {
  id: "settings",
  geminiApiKey: "",
  theme: "system",
  defaultModel: "gemini-3-flash",
  promptTemplates,
};

export const defaultProfile: Profile = {
  id: "profile",
  personalInfo: {
    fullName: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    address: "",
    linkedin: "",
    github: "",
    website: "",
  },
  summary: "",
  skills: [],
  experience: [],
  education: [],
  projects: [],
  baseCvLatex: "",
  cvPlainText: "",
  extraFiles: [],
  extraNotes: "",
  coverLetterPreferences: "",
  updatedAt: new Date(0).toISOString(),
};

export const defaultBrief: ApprovedBrief = {
  emphasis: [],
  projects: [],
  motivations: "",
  tone: "Confident, concise, and specific",
  exclusions: "",
  emailNotes: "",
};

export const defaultArtifacts: ApplicationArtifacts = {
  cvPreviewText: "",
  cvLatex: "",
  cvPdfBase64: "",
  cvCompileError: "",
  coverLetterPreviewText: "",
  coverLetterLatex: "",
  coverLetterPdfBase64: "",
  coverLetterCompileError: "",
  emailText: "",
};

export function createEmptyApplicationDraft(
  companyName = "",
  roleTitle = "",
): ApplicationDraft {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    companyName,
    roleTitle,
    jobDescription: "",
    toggles: {
      cv: true,
      coverLetter: true,
      email: true,
    },
    messages: [],
    approvedBrief: structuredClone(defaultBrief),
    artifacts: structuredClone(defaultArtifacts),
    status: "draft",
    createdAt: now,
    updatedAt: now,
  };
}
