import { generateText } from "ai";

import { buildLatexRepairPrompt } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest } from "@/lib/ai/server";
import type { PromptTemplates } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { apiKey, model, latex, error, templates } = await parseRequest<{
      apiKey: string;
      model?: string;
      latex: string;
      error: string;
      templates: PromptTemplates;
    }>(request);

    assertApiKey(apiKey);

    const result = await generateText({
      model: createModel(apiKey, model),
      prompt: buildLatexRepairPrompt(templates.latexRepair, latex, error),
      temperature: 0.1,
    });

    return Response.json({ latex: result.text.trim() });
  } catch (caught) {
    return Response.json(
      {
        error: caught instanceof Error ? caught.message : "LaTeX repair failed.",
      },
      { status: 400 },
    );
  }
}
