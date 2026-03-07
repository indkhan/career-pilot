"use client";

import type {
  ApplicationDraft,
  CvSectionExtractionState,
  CvSectionKey,
  CvSectionGenerationRun,
  LlmProvider,
  Profile,
  PromptTemplates,
  WorkflowTransition,
} from "@/lib/types";

interface BasePayload {
  provider: LlmProvider;
  apiKey: string;
  model: string;
}

export interface LatexGenerationResult {
  latex: string;
  pdfBase64?: string;
  compileError?: string;
  compileLog?: string;
  failedStage?: string | null;
  repairAttempted?: boolean;
  repairLatex?: string;
  elapsedMs?: number;
}

async function postJson<TResponse>(
  url: string,
  body: unknown,
): Promise<TResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    const details = [data.error, data.failedStage, data.compileLog]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .join("\n\n");
    throw new Error(details || "Request failed.");
  }

  return data as TResponse;
}

export async function validateProviderKey(payload: BasePayload) {
  return postJson<{ ok: boolean }>("/api/ai/validate-key", payload);
}

export async function fetchProviderModels(payload: Pick<BasePayload, "provider" | "apiKey">) {
  return postJson<{ models: string[]; defaultModel: string }>(
    "/api/ai/models",
    payload,
  );
}

export async function parseProfileFromCv(
  payload: BasePayload & { cvLatex: string },
) {
  return postJson<{
    personalInfo: Profile["personalInfo"];
    summary: string;
    skills: string[];
    experience: Profile["experience"];
    education: Profile["education"];
    projects: Profile["projects"];
    cvPlainText: string;
  }>("/api/ai/profile-parse", payload);
}

export async function generateTextArtifact(
  url: string,
  payload: BasePayload & {
    profile: Profile;
    draft: ApplicationDraft;
    templates: PromptTemplates;
  },
) {
  return postJson<{ text: string }>(url, payload);
}

export async function generateLatexArtifact(
  url: string,
  payload: BasePayload & {
    profile: Profile;
    draft: ApplicationDraft;
    templates: PromptTemplates;
  },
) {
  return postJson<LatexGenerationResult>(url, payload);
}

export async function extractCvSections(payload: { latex: string }) {
  return postJson<CvSectionExtractionState>("/api/ai/extract-cv-sections", payload);
}

export async function generateCvSections(
  payload: BasePayload & {
    profile: Profile;
    draft: ApplicationDraft;
    templates: PromptTemplates;
    regenerateKeys?: CvSectionKey[];
    currentRun?: CvSectionGenerationRun | null;
  },
) {
  return postJson<CvSectionGenerationRun>("/api/ai/generate-cv-sections", payload);
}

export async function assembleCvSections(
  payload: BasePayload & {
    profile: Profile;
    draft: ApplicationDraft;
    templates: PromptTemplates;
    run: CvSectionGenerationRun;
  },
) {
  return postJson<LatexGenerationResult & { sectionRun: CvSectionGenerationRun }>(
    "/api/ai/assemble-cv",
    payload,
  );
}

export async function compileLatex(latex: string) {
  return postJson<{ base64: string; sanitizedLatex?: string }>("/api/latex/compile", { latex });
}

export async function repairLatex(
  payload: BasePayload & {
    latex: string;
    error: string;
    baseCvLatex: string;
    templates: PromptTemplates;
  },
) {
  return postJson<{ latex: string; elapsedMs?: number }>("/api/ai/repair-latex", payload);
}

export async function sendApplicationChat(payload: {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  profile: Profile;
  draft: ApplicationDraft;
  templates: PromptTemplates;
  messages: ApplicationDraft["messages"];
}) {
  return postJson<{ text: string; transition: WorkflowTransition | null }>(
    "/api/ai/application-chat",
    payload,
  );
}

export function base64ToPdfUrl(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
}
