import { generateText } from "ai";

import { buildLatexRepairPrompt } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest, withTimeout } from "@/lib/ai/server";
import { compileLatexWithService } from "@/lib/latex";
import type { CvSectionGenerationRun, Profile, PromptTemplates } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const { provider, apiKey, model, profile, templates, run } = await parseRequest<{
      provider: "google" | "groq";
      apiKey: string;
      model?: string;
      profile: Profile;
      templates: PromptTemplates;
      run: CvSectionGenerationRun;
    }>(request);

    assertApiKey(provider, apiKey);

    const startedAt = Date.now();
    const compileResult = await compileLatexWithService(run.assembledLatex);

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
        sectionRun: {
          ...run,
          assembledLatex: compileResult.sanitizedLatex,
        },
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
        sectionRun: {
          ...run,
          assembledLatex: repairedCompileResult.sanitizedLatex,
        },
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
      sectionRun: {
        ...run,
        assembledLatex: compileResult.sanitizedLatex,
      },
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "CV assembly failed.",
      },
      { status: 400 },
    );
  }
}
