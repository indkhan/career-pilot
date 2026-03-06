"use client";

import type { ApplicationDraft, Profile, PromptTemplates } from "@/lib/types";

interface BasePayload {
  apiKey: string;
  model: string;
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
    throw new Error(data.error || "Request failed.");
  }

  return data as TResponse;
}

export async function validateGeminiKey(payload: BasePayload) {
  return postJson<{ ok: boolean }>("/api/ai/validate-key", payload);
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
  return postJson<{ latex: string }>(url, payload);
}

export async function compileLatex(latex: string) {
  return postJson<{ base64: string }>("/api/latex/compile", { latex });
}

export async function repairLatex(
  payload: BasePayload & {
    latex: string;
    error: string;
    templates: PromptTemplates;
  },
) {
  return postJson<{ latex: string }>("/api/ai/repair-latex", payload);
}

export async function streamApplicationChat(payload: {
  apiKey: string;
  model: string;
  profile: Profile;
  draft: ApplicationDraft;
  templates: PromptTemplates;
  messages: ApplicationDraft["messages"];
}) {
  const response = await fetch("/api/ai/application-chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({ error: "Chat failed." }));
    throw new Error(data.error || "Chat failed.");
  }

  return response.body;
}

export function base64ToPdfUrl(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
}
