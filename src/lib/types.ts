export type ThemeMode = "system" | "light" | "dark";
export type LlmProvider = "google" | "groq";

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

export type CvSectionKey =
  | "profile"
  | "experience"
  | "projects"
  | "education"
  | "skills_languages";

export type CanonicalCvSectionStatus = "ready" | "needs_review";

export interface CanonicalCvSection {
  key: CvSectionKey;
  label: string;
  sourceLatex: string;
  plainText: string;
  detectedHeadings: string[];
  status: CanonicalCvSectionStatus;
  unmatchedReason: string;
}

export type UnmatchedCvBlockResolution =
  | "unresolved"
  | "keep_static"
  | "moved_to_section";

export interface UnmatchedCvBlock {
  id: string;
  heading: string;
  latex: string;
  plainText: string;
  resolution: UnmatchedCvBlockResolution;
  targetKey: CvSectionKey | null;
}

export type CvSectionTemplateSegment =
  | {
      type: "static";
      latex: string;
    }
  | {
      type: "section";
      key: CvSectionKey;
    }
  | {
      type: "unmatched";
      blockId: string;
    };

export interface CvSectionExtractionState {
  sections: Record<CvSectionKey, CanonicalCvSection>;
  unmatchedLatex: string;
  unmatchedBlocks: UnmatchedCvBlock[];
  lastExtractedAt: string;
  sourceHash: string;
  template: CvSectionTemplateSegment[];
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
  chatSystemCore: string;
  chatStageCvDiscussion: string;
  chatStageCoverLetterDiscussion: string;
  chatStageEmailDiscussion: string;
  cvPreview: string;
  cvLatex: string;
  cvSectionPlanner: string;
  cvSectionWorker: string;
  cvSectionReviewer: string;
  coverLetterPreview: string;
  coverLetterLatex: string;
  emailDraft: string;
  latexRepair: string;
}

export type WorkflowStage =
  | "cv_discussion"
  | "cv_preview_review"
  | "cv_pdf_review"
  | "cover_letter_discussion"
  | "cover_letter_preview_review"
  | "cover_letter_pdf_review"
  | "email_discussion"
  | "complete";

export type WorkflowTransitionType =
  | "complete_cv_discussion"
  | "complete_cv_preview_review"
  | "complete_cv_pdf_review"
  | "complete_cover_letter_discussion"
  | "complete_cover_letter_preview_review"
  | "complete_cover_letter_pdf_review"
  | "complete_email_stage"
  | "complete_application";

export interface WorkflowTransition {
  type: WorkflowTransitionType;
  reason: string;
}

export interface Settings {
  id: "settings";
  provider: LlmProvider;
  googleApiKey: string;
  groqApiKey: string;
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
  cvSectionExtraction: CvSectionExtractionState;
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
  cvPreviewDraftText: string;
  cvLatex: string;
  cvPdfBase64: string;
  cvCompileError: string;
  cvRepairLatex: string;
  cvGenerationElapsedMs: number;
  cvSectionRun: CvSectionGenerationRun | null;
  coverLetterPreviewText: string;
  coverLetterPreviewDraftText: string;
  coverLetterLatex: string;
  coverLetterPdfBase64: string;
  coverLetterCompileError: string;
  coverLetterRepairLatex: string;
  coverLetterGenerationElapsedMs: number;
  emailText: string;
}

export type CvSectionDraftStatus =
  | "pending"
  | "generated"
  | "approved"
  | "edited"
  | "rework_requested";

export interface CvSectionDraft {
  key: CvSectionKey;
  label: string;
  sourceLatex: string;
  proposedLatex: string;
  rationale: string;
  status: CvSectionDraftStatus;
}

export interface CvSectionGenerationRun {
  sharedBrief: string;
  keywordTargets: string[];
  reviewerNotes: string;
  drafts: Record<CvSectionKey, CvSectionDraft>;
  assembledLatex: string;
  lastGeneratedAt: string;
}

export interface ApplicationDraft {
  id: string;
  companyName: string;
  roleTitle: string;
  jobDescription: string;
  providerOverride: LlmProvider | null;
  modelOverride: string;
  toggles: ApplicationToggles;
  workflowStage: WorkflowStage;
  pendingTransition: WorkflowTransition | null;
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
