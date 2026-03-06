import { generateObject } from "ai";

import { buildProfileParsingPrompt } from "@/lib/ai/prompts";
import { profileParseSchema } from "@/lib/ai/schemas";
import { assertApiKey, createModel, parseRequest } from "@/lib/ai/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { provider, apiKey, model, cvLatex } = await parseRequest<{
      provider: "google" | "groq";
      apiKey: string;
      model?: string;
      cvLatex: string;
    }>(request);

    assertApiKey(provider, apiKey);

    const result = await generateObject({
      model: createModel(provider, apiKey, model),
      schema: profileParseSchema,
      prompt: buildProfileParsingPrompt(cvLatex),
    });

    return Response.json(result.object);
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Profile parsing failed.",
      },
      { status: 400 },
    );
  }
}
