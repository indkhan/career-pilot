import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { ModelMessage } from "ai";

import type { ChatMessage, LlmProvider } from "@/lib/types";

export function createModel(
  providerName: LlmProvider,
  apiKey: string,
  modelId = providerName === "groq" ? "moonshotai/kimi-k2-instruct-0905" : "gemini-3-flash",
) {
  const provider =
    providerName === "groq"
      ? createGroq({ apiKey })
      : createGoogleGenerativeAI({
          apiKey,
        });

  return provider(modelId);
}

export function assertApiKey(providerName: LlmProvider, apiKey: string | undefined) {
  if (!apiKey?.trim()) {
    throw new Error(
      providerName === "groq"
        ? "Missing Groq API key."
        : "Missing Google AI Studio API key.",
    );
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
