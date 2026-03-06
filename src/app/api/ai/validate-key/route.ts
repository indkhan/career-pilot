import { generateText } from "ai";

import { assertApiKey, createModel, parseRequest } from "@/lib/ai/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { provider, apiKey, model } = await parseRequest<{
      provider: "google" | "groq";
      apiKey: string;
      model?: string;
    }>(request);

    assertApiKey(provider, apiKey);

    const result = await generateText({
      model: createModel(provider, apiKey, model),
      prompt: "Reply with exactly: OK",
      maxOutputTokens: 10,
    });

    return Response.json({
      ok: result.text.trim().toUpperCase().includes("OK"),
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Key validation failed.",
      },
      { status: 400 },
    );
  }
}
