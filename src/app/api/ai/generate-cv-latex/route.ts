import { generateText } from "ai";

import { buildCvLatexPrompt } from "@/lib/ai/prompts";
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
      prompt: buildCvLatexPrompt(templates.cvLatex, profile, draft),
      temperature: 0.3,
    });

    return Response.json({ latex: result.text.trim() });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "CV LaTeX generation failed." },
      { status: 400 },
    );
  }
}
