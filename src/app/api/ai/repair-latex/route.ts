import { generateText } from "ai";

import { buildLatexRepairPrompt } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest, withTimeout } from "@/lib/ai/server";
import type { PromptTemplates } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request: Request) {
  try {
    const { apiKey, model, latex, error, baseCvLatex, templates } = await parseRequest<{
      apiKey: string;
      model?: string;
      latex: string;
      error: string;
      baseCvLatex: string;
      templates: PromptTemplates;
    }>(request);

    assertApiKey(apiKey);

    const startedAt = Date.now();
    const result = await withTimeout(
      generateText({
        model: createModel(apiKey, model),
        prompt: buildLatexRepairPrompt(templates.latexRepair, latex, error, baseCvLatex),
        temperature: 0.1,
      }),
      90_000,
      "LaTeX repair",
    );

    return Response.json({ latex: result.text.trim(), elapsedMs: Date.now() - startedAt });
  } catch (caught) {
    return Response.json(
      {
        error: caught instanceof Error ? caught.message : "LaTeX repair failed.",
      },
      { status: 400 },
    );
  }
}
