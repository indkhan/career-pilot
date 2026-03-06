import { generateText } from "ai";

import { buildEmailPrompt } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest } from "@/lib/ai/server";
import type { ApplicationDraft, Profile, PromptTemplates } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { apiKey, model, profile, draft, templates } = await parseRequest<{
      apiKey: string;
      model?: string;
      profile: Profile;
      draft: ApplicationDraft;
      templates: PromptTemplates;
    }>(request);

    assertApiKey(apiKey);

    const result = await generateText({
      model: createModel(apiKey, model),
      prompt: buildEmailPrompt(templates.emailDraft, profile, draft),
      temperature: 0.8,
    });

    return Response.json({ text: result.text.trim() });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Email generation failed." },
      { status: 400 },
    );
  }
}
