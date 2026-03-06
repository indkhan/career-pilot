import { generateText } from "ai";

import { buildCvLatexPrompt, buildLatexRepairPrompt } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest, withTimeout } from "@/lib/ai/server";
import { compileLatexWithService } from "@/lib/latex";
import type { ApplicationDraft, Profile, PromptTemplates } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const { provider, apiKey, model, profile, draft, templates } = await parseRequest<{
      provider: "google" | "groq";
      apiKey: string;
      model?: string;
      profile: Profile;
      draft: ApplicationDraft;
      templates: PromptTemplates;
    }>(request);

    assertApiKey(provider, apiKey);

    const startedAt = Date.now();
    const generation = await withTimeout(
      generateText({
        model: createModel(provider, apiKey, model),
        prompt: buildCvLatexPrompt(templates.cvLatex, profile, draft),
        temperature: 0.3,
      }),
      150_000,
      "CV LaTeX generation",
    );
    const generatedLatex = generation.text.trim();
    const compileResult = await compileLatexWithService(generatedLatex);

    if (compileResult.ok) {
      return Response.json({
        latex: compileResult.sanitizedLatex,
        pdfBase64: compileResult.base64,
        compileError: "",
        compileLog: "",
        failedStage: null,
        repairAttempted: false,
        repairLatex: "",
        elapsedMs: Date.now() - startedAt,
      });
    }

    const repair = await withTimeout(
      generateText({
        model: createModel(provider, apiKey, model),
        prompt: buildLatexRepairPrompt(
          templates.latexRepair,
          compileResult.sanitizedLatex,
          compileResult.compileLog,
          profile.baseCvLatex,
        ),
        temperature: 0.1,
      }),
      90_000,
      "CV LaTeX repair",
    );
    const repairedLatex = repair.text.trim();
    const repairedCompileResult = await compileLatexWithService(repairedLatex);

    if (repairedCompileResult.ok) {
      return Response.json({
        latex: repairedCompileResult.sanitizedLatex,
        pdfBase64: repairedCompileResult.base64,
        compileError: "",
        compileLog: "",
        failedStage: null,
        repairAttempted: true,
        repairLatex: repairedCompileResult.sanitizedLatex,
        elapsedMs: Date.now() - startedAt,
      });
    }

    return Response.json({
      latex: compileResult.sanitizedLatex,
      pdfBase64: "",
      compileError: repairedCompileResult.error,
      compileLog: repairedCompileResult.compileLog,
      failedStage: repairedCompileResult.stage,
      repairAttempted: true,
      repairLatex: repairedCompileResult.sanitizedLatex,
      elapsedMs: Date.now() - startedAt,
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "CV LaTeX generation failed.",
      },
      { status: 400 },
    );
  }
}
