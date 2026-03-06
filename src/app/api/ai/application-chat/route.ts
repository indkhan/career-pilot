import { streamText } from "ai";

import { buildChatSystemPrompt } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest, toModelMessages } from "@/lib/ai/server";
import type { ApplicationDraft, Profile, PromptTemplates } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { apiKey, model, profile, draft, templates, messages } = await parseRequest<{
      apiKey: string;
      model?: string;
      profile: Profile;
      draft: ApplicationDraft;
      templates: PromptTemplates;
      messages: ApplicationDraft["messages"];
    }>(request);

    assertApiKey(apiKey);

    const result = streamText({
      model: createModel(apiKey, model),
      system: buildChatSystemPrompt(templates, profile, draft),
      messages: toModelMessages(messages),
      temperature: 0.7,
    });

    return result.toTextStreamResponse();
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Chat generation failed.",
      },
      { status: 400 },
    );
  }
}
