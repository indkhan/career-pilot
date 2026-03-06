import { generateText, tool } from "ai";
import { z } from "zod";

import { buildChatSystemPrompt, getAllowedTransitions } from "@/lib/ai/prompts";
import { assertApiKey, createModel, parseRequest, toModelMessages } from "@/lib/ai/server";
import type {
  ApplicationDraft,
  Profile,
  PromptTemplates,
  WorkflowTransition,
  WorkflowTransitionType,
} from "@/lib/types";

export const runtime = "nodejs";

function makeTransitionTool(toolName: WorkflowTransitionType, description: string) {
  return tool({
    description,
    inputSchema: z.object({
      reason: z
        .string()
        .min(1)
        .describe("A short internal reason for why this stage is ready to move forward."),
    }),
  });
}

function buildToolsForStage(stage: ApplicationDraft["workflowStage"]) {
  const allowed = new Set(getAllowedTransitions(stage));

  const tools = {
    complete_cv_discussion: makeTransitionTool(
      "complete_cv_discussion",
      "Call this when the CV discussion is complete and the UI should show the Make now action for the CV preview.",
    ),
    complete_cv_preview_review: makeTransitionTool(
      "complete_cv_preview_review",
      "Call this when the user clearly approves the CV preview and is ready for PDF generation.",
    ),
    complete_cv_pdf_review: makeTransitionTool(
      "complete_cv_pdf_review",
      "Call this when the user clearly approves the CV PDF stage as done.",
    ),
    complete_cover_letter_discussion: makeTransitionTool(
      "complete_cover_letter_discussion",
      "Call this when the cover letter discussion is complete and the UI should show the Make now action for the cover letter preview.",
    ),
    complete_cover_letter_preview_review: makeTransitionTool(
      "complete_cover_letter_preview_review",
      "Call this when the user clearly approves the cover letter preview and is ready for PDF generation.",
    ),
    complete_cover_letter_pdf_review: makeTransitionTool(
      "complete_cover_letter_pdf_review",
      "Call this when the user clearly approves the cover letter PDF stage as done.",
    ),
    complete_email_stage: makeTransitionTool(
      "complete_email_stage",
      "Call this when the user is ready to generate the final email draft.",
    ),
    complete_application: makeTransitionTool(
      "complete_application",
      "Call this when the workflow is complete and no more stages remain.",
    ),
  } as const;

  return Object.fromEntries(
    Object.entries(tools).filter(([name]) => allowed.has(name as WorkflowTransitionType)),
  );
}

function fallbackTransitionText(transition: WorkflowTransition | null) {
  switch (transition?.type) {
    case "complete_cv_discussion":
      return "We have enough alignment on the CV strategy. You can make the CV preview now.";
    case "complete_cv_preview_review":
      return "The CV preview looks approved. You can generate the PDF now.";
    case "complete_cv_pdf_review":
      return "The CV stage looks complete.";
    case "complete_cover_letter_discussion":
      return "We have enough alignment on the cover letter strategy. You can make the cover letter preview now.";
    case "complete_cover_letter_preview_review":
      return "The cover letter preview looks approved. You can generate the PDF now.";
    case "complete_cover_letter_pdf_review":
      return "The cover letter stage looks complete.";
    case "complete_email_stage":
      return "We are ready to generate the email draft now.";
    case "complete_application":
      return "All selected stages are complete.";
    default:
      return "";
  }
}

export async function POST(request: Request) {
  try {
    const { provider, apiKey, model, profile, draft, templates, messages } = await parseRequest<{
      provider: "google" | "groq";
      apiKey: string;
      model?: string;
      profile: Profile;
      draft: ApplicationDraft;
      templates: PromptTemplates;
      messages: ApplicationDraft["messages"];
    }>(request);

    assertApiKey(provider, apiKey);

    const result = await generateText({
      model: createModel(provider, apiKey, model),
      system: buildChatSystemPrompt(templates, profile, draft),
      messages: toModelMessages(messages),
      tools: buildToolsForStage(draft.workflowStage),
      temperature: 0.7,
    });

    const toolCall = result.toolCalls[0];
    const transition = toolCall
      ? ({
          type: toolCall.toolName as WorkflowTransitionType,
          reason:
            typeof toolCall.input === "object" &&
            toolCall.input !== null &&
            "reason" in toolCall.input &&
            typeof toolCall.input.reason === "string"
              ? toolCall.input.reason
              : "Stage ready to advance.",
        } satisfies WorkflowTransition)
      : null;

    return Response.json({
      text: result.text.trim() || fallbackTransitionText(transition),
      transition,
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Chat generation failed.",
      },
      { status: 400 },
    );
  }
}
