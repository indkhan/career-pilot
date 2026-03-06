import { generateText } from "ai";

import { assertApiKey, createModel, parseRequest } from "@/lib/ai/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { apiKey, model } = await parseRequest<{
      apiKey: string;
      model?: string;
    }>(request);

    assertApiKey(apiKey);

    const result = await generateText({
      model: createModel(apiKey, model),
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
