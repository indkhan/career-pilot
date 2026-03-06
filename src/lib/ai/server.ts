import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { ModelMessage } from "ai";

import type { ChatMessage } from "@/lib/types";

export function createModel(apiKey: string, modelId = "gemini-3-flash") {
  const provider = createGoogleGenerativeAI({
    apiKey,
  });

  return provider(modelId);
}

export function assertApiKey(apiKey: string | undefined) {
  if (!apiKey?.trim()) {
    throw new Error("Missing Google AI Studio Gemini API key.");
  }
}

export function toModelMessages(messages: ChatMessage[]): ModelMessage[] {
  return messages.map((message) => ({
    role: message.role,
    content: [{ type: "text", text: message.content }],
  }));
}

export async function parseRequest<T>(request: Request) {
  return (await request.json()) as T;
}
