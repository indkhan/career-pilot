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

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
) {
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)} seconds.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}
