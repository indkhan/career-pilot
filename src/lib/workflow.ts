import { defaultArtifacts, defaultBrief, defaultSettings } from "@/lib/defaults";
import { normalizeCvSectionExtractionState } from "@/lib/cv-sections";
import type {
  ApplicationArtifacts,
  ApplicationDraft,
  ApplicationToggles,
  LlmProvider,
  Profile,
  Settings,
  WorkflowStage,
  WorkflowTransition,
} from "@/lib/types";

export function getInitialWorkflowStage(toggles: ApplicationToggles): WorkflowStage {
  if (toggles.cv) return "cv_discussion";
  if (toggles.coverLetter) return "cover_letter_discussion";
  if (toggles.email) return "email_discussion";
  return "complete";
}

export function getNextStageAfterCv(toggles: ApplicationToggles): WorkflowStage {
  if (toggles.coverLetter) return "cover_letter_discussion";
  if (toggles.email) return "email_discussion";
  return "complete";
}

export function getNextStageAfterCoverLetter(toggles: ApplicationToggles): WorkflowStage {
  if (toggles.email) return "email_discussion";
  return "complete";
}

export function getDiscussionStageLabel(stage: WorkflowStage) {
  switch (stage) {
    case "cv_discussion":
      return "CV discussion";
    case "cv_preview_review":
      return "CV preview";
    case "cv_pdf_review":
      return "CV PDF review";
    case "cover_letter_discussion":
      return "Cover letter discussion";
    case "cover_letter_preview_review":
      return "Cover letter preview";
    case "cover_letter_pdf_review":
      return "Cover letter PDF review";
    case "email_discussion":
      return "Email";
    case "complete":
      return "Complete";
  }
}

export function getStageDescription(stage: WorkflowStage) {
  switch (stage) {
    case "cv_discussion":
      return "Discuss whether the CV needs changes and agree on the strategy.";
    case "cv_preview_review":
      return "Review the CV text before generating LaTeX and PDF.";
    case "cv_pdf_review":
      return "Review the compiled CV PDF and either approve it or go back for changes.";
    case "cover_letter_discussion":
      return "Discuss the cover letter before creating the preview.";
    case "cover_letter_preview_review":
      return "Review the cover letter text before generating LaTeX and PDF.";
    case "cover_letter_pdf_review":
      return "Review the compiled cover letter PDF.";
    case "email_discussion":
      return "Draft the application email after the document stages are done.";
    case "complete":
      return "All selected stages are complete.";
  }
}

export function normalizeSettings(settings: Settings): Settings {
  const normalized = {
    ...defaultSettings,
    ...settings,
    provider:
      settings.provider ??
      ((settings as Settings & { geminiApiKey?: string }).geminiApiKey ? "google" : defaultSettings.provider),
    googleApiKey:
      settings.googleApiKey ??
      (settings as Settings & { geminiApiKey?: string }).geminiApiKey ??
      defaultSettings.googleApiKey,
    groqApiKey: settings.groqApiKey ?? defaultSettings.groqApiKey,
  };

  return {
    ...normalized,
    promptTemplates: {
      ...defaultSettings.promptTemplates,
      ...settings.promptTemplates,
    },
  };
}

export function normalizeProfile(profile: Profile): Profile {
  return {
    ...profile,
    cvSectionExtraction: normalizeCvSectionExtractionState(profile.cvSectionExtraction),
  };
}

export function getActiveApiKey(settings: Settings) {
  return settings.provider === "groq" ? settings.groqApiKey : settings.googleApiKey;
}

export function getApiKeyForProvider(settings: Settings, provider: LlmProvider) {
  return provider === "groq" ? settings.groqApiKey : settings.googleApiKey;
}

export function getDraftModelConfig(
  draft: Pick<ApplicationDraft, "providerOverride" | "modelOverride">,
  settings: Settings,
) {
  const provider = draft.providerOverride ?? settings.provider;
  const model = draft.modelOverride || settings.defaultModel;

  return {
    provider,
    model,
    apiKey: getApiKeyForProvider(settings, provider),
  };
}

export function normalizeArtifacts(
  artifacts: Partial<ApplicationArtifacts> | undefined,
): ApplicationArtifacts {
  const normalized = {
    ...defaultArtifacts,
    ...artifacts,
  };

  return {
    ...normalized,
    cvPreviewDraftText: normalized.cvPreviewDraftText || normalized.cvPreviewText,
    coverLetterPreviewDraftText:
      normalized.coverLetterPreviewDraftText || normalized.coverLetterPreviewText,
  };
}

export function normalizeApplicationDraft(
  draft: Partial<ApplicationDraft> & Pick<ApplicationDraft, "id">,
): ApplicationDraft {
  const toggles = {
    cv: true,
    coverLetter: true,
    email: true,
    ...draft.toggles,
  };

  return {
    id: draft.id,
    companyName: draft.companyName ?? "",
    roleTitle: draft.roleTitle ?? "",
    jobDescription: draft.jobDescription ?? "",
    providerOverride: draft.providerOverride ?? null,
    modelOverride: draft.modelOverride ?? "",
    toggles,
    workflowStage: draft.workflowStage ?? getInitialWorkflowStage(toggles),
    pendingTransition: draft.pendingTransition ?? null,
    messages: draft.messages ?? [],
    approvedBrief: {
      ...defaultBrief,
      ...draft.approvedBrief,
    },
    artifacts: normalizeArtifacts(draft.artifacts),
    status: draft.status ?? "draft",
    createdAt: draft.createdAt ?? new Date().toISOString(),
    updatedAt: draft.updatedAt ?? new Date().toISOString(),
  };
}

export function clearPendingTransition(draft: ApplicationDraft): ApplicationDraft {
  return {
    ...draft,
    pendingTransition: null,
  };
}

export function setPendingTransition(
  draft: ApplicationDraft,
  transition: WorkflowTransition | null,
): ApplicationDraft {
  return {
    ...draft,
    pendingTransition: transition,
  };
}
