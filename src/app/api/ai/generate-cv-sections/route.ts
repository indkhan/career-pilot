import { runCvSectionWorkflow } from "@/lib/ai/cv-section-workflow";
import { assertApiKey, parseRequest } from "@/lib/ai/server";
import type {
  ApplicationDraft,
  CvSectionGenerationRun,
  CvSectionKey,
  Profile,
  PromptTemplates,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const { provider, apiKey, model, profile, draft, templates, regenerateKeys, currentRun } =
      await parseRequest<{
        provider: "google" | "groq";
        apiKey: string;
        model?: string;
        profile: Profile;
        draft: ApplicationDraft;
        templates: PromptTemplates;
        regenerateKeys?: CvSectionKey[];
        currentRun?: CvSectionGenerationRun | null;
      }>(request);

    assertApiKey(provider, apiKey);

    const run = await runCvSectionWorkflow({
      provider,
      apiKey,
      model,
      profile,
      draft,
      templates,
      regenerateKeys,
      currentRun,
    });

    return Response.json(run);
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "CV section generation failed.",
      },
      { status: 400 },
    );
  }
}
