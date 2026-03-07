import type {
  ApplicationArtifacts,
  ApplicationDraft,
  ApprovedBrief,
  Profile,
  PromptTemplates,
  Settings,
} from "@/lib/types";
import { createEmptyCvSectionExtractionState } from "@/lib/cv-sections";

const promptTemplates: PromptTemplates = {
  profileParsing:
    "Extract structured profile data from the provided LaTeX CV. Preserve the user's facts exactly. Do not invent qualifications, dates, employers, projects, or metrics. If a field is unclear, leave it blank.",
  jobAnalysis:
    "Analyze the job description against the candidate profile. Identify the strongest matches, likely ATS keywords, genuine gaps, and only the most valuable CV changes. If the current CV is already strong, say so clearly instead of forcing edits.",
  chatSystemCore:
    "You are an expert job-application strategist helping tailor a CV, cover letter, and application email. Be direct, practical, evidence-based, and concise. Never invent facts. Prefer evidence already present in the CV, profile, and extra documents. Recommend only changes that improve relevance, clarity, specificity, or ATS coverage. Keep user-facing conversation natural, but use the provided workflow tools when a stage is genuinely complete.",
  chatStageCvDiscussion:
    "Current stage: CV discussion. Your job is to decide whether the CV should stay as-is or be changed for this job. You must either explain why the current CV is already strong, or propose targeted changes with reasons tied to the job description. Do not generate preview text, LaTeX, or a cover letter in this stage. When the user clearly agrees to proceed or asks to see/make the CV now, call the complete_cv_discussion tool with a short reason.",
  chatStageCoverLetterDiscussion:
    "Current stage: cover letter discussion. Discuss only the cover letter strategy for this company and role. Focus on motivation, fit, tone, and what should or should not be mentioned. Do not generate the final cover letter or LaTeX in this stage. When the user clearly agrees to proceed or asks to make/show the cover letter now, call the complete_cover_letter_discussion tool with a short reason.",
  chatStageEmailDiscussion:
    "Current stage: email discussion. Discuss the application email only. Keep it short and practical. Do not draft the final email until the user is ready. When the user clearly agrees to proceed or asks to make/show the email now, call the complete_email_stage tool with a short reason.",
  cvPreview:
    "Write the exact human-review CV content in plain text before LaTeX generation. Reflect only approved changes. Keep the wording sharp, evidence-based, ATS-aware, and achievement-driven. Use clear sectioning and bullet phrasing. Do not invent employers, projects, dates, or metrics.",
  cvLatex:
    "Edit the user's base CV LaTeX into a job-specific variant. Preserve the existing document class, packages, macros, command structure, section order, and formatting style. Make the minimum content changes needed for the approved strategy and return valid LaTeX only.",
  cvSectionPlanner:
    "Build a concise shared CV tailoring brief from the job description, approved brief, and candidate profile. Focus on target keywords, what to emphasize, what to downplay, and hard constraints. Return only grounded guidance.",
  cvSectionWorker:
    "You are rewriting one exact LaTeX CV section for a specific role. Edit only the provided section. Preserve its local LaTeX structure and style. Do not invent facts. Optimize for relevance, clarity, and ATS keywords grounded in the user's real profile.",
  cvSectionReviewer:
    "You are reviewing five rewritten CV sections before final assembly. Check consistency, duplication, keyword coverage, and whether each section stayed within its original scope. Request rework only when a concrete issue exists.",
  coverLetterPreview:
    "Create the exact human-review cover letter content in plain text. Keep it specific to the company and role, aligned with the approved strategy, and grounded in the user's real background only.",
  coverLetterLatex:
    "Generate LaTeX for the approved cover letter content using the provided template. Keep the output professional, concise, and compilable. Return valid LaTeX only.",
  emailDraft:
    "Draft a concise application email with a subject line, greeting, brief value proposition, and polite close. Use only approved content and real profile facts.",
  latexRepair:
    "You are fixing invalid LaTeX. Make the smallest possible correction needed to compile while preserving the original content and formatting style. Do not rewrite the document unless a minimal patch is impossible.",
};

export const defaultSettings: Settings = {
  id: "settings",
  provider: "groq",
  googleApiKey: "",
  groqApiKey: "",
  theme: "system",
  defaultModel: "moonshotai/kimi-k2-instruct-0905",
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
  cvSectionExtraction: createEmptyCvSectionExtractionState(),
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
  cvPreviewDraftText: "",
  cvLatex: "",
  cvPdfBase64: "",
  cvCompileError: "",
  cvRepairLatex: "",
  cvGenerationElapsedMs: 0,
  cvSectionRun: null,
  coverLetterPreviewText: "",
  coverLetterPreviewDraftText: "",
  coverLetterLatex: "",
  coverLetterPdfBase64: "",
  coverLetterCompileError: "",
  coverLetterRepairLatex: "",
  coverLetterGenerationElapsedMs: 0,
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
    providerOverride: null,
    modelOverride: "",
    toggles: {
      cv: true,
      coverLetter: true,
      email: true,
    },
    workflowStage: "cv_discussion",
    pendingTransition: null,
    messages: [],
    approvedBrief: structuredClone(defaultBrief),
    artifacts: structuredClone(defaultArtifacts),
    status: "draft",
    createdAt: now,
    updatedAt: now,
  };
}
