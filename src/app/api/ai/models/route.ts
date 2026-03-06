import { assertApiKey, parseRequest } from "@/lib/ai/server";
import type { LlmProvider } from "@/lib/types";

export const runtime = "nodejs";

const GOOGLE_MODELS = ["gemini-3-flash", "gemini-2.5-flash", "gemini-2.5-pro"];
const GROQ_DEFAULT_MODEL = "moonshotai/kimi-k2-instruct-0905";

export async function POST(request: Request) {
  try {
    const { provider, apiKey } = await parseRequest<{
      provider: LlmProvider;
      apiKey: string;
    }>(request);

    assertApiKey(provider, apiKey);

    if (provider === "google") {
      return Response.json({
        models: GOOGLE_MODELS,
        defaultModel: "gemini-3-flash",
      });
    }

    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    const data = (await response.json()) as {
      data?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(data.error?.message || "Failed to load Groq models.");
    }

    const models = (data.data ?? [])
      .map((entry) => entry.id)
      .filter((entry): entry is string => typeof entry === "string")
      .sort((left, right) => left.localeCompare(right));

    return Response.json({
      models,
      defaultModel: models.includes(GROQ_DEFAULT_MODEL)
        ? GROQ_DEFAULT_MODEL
        : (models[0] ?? GROQ_DEFAULT_MODEL),
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Failed to load models.",
      },
      { status: 400 },
    );
  }
}
