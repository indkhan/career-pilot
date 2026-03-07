import { generateObject } from "ai";
import { END, START, StateGraph, StateSchema } from "@langchain/langgraph";
import { z } from "zod";

import {
  buildCvSectionPlannerPrompt,
  buildCvSectionReviewerPrompt,
  buildCvSectionWorkerPrompt,
} from "@/lib/ai/prompts";
import {
  cvSectionPlanSchema,
  cvSectionReviewerSchema,
  cvSectionWorkerSchema,
} from "@/lib/ai/schemas";
import { createModel } from "@/lib/ai/server";
import {
  assembleCvFromSections,
  canGenerateCvFromSections,
  cvSectionKeyOrder,
} from "@/lib/cv-sections";
import type {
  ApplicationDraft,
  CvSectionDraft,
  CvSectionGenerationRun,
  CvSectionKey,
  Profile,
  PromptTemplates,
} from "@/lib/types";

const WorkflowState = new StateSchema({
  sharedBrief: z.string().default(""),
  keywordTargets: z.array(z.string()).default(() => []),
  drafts: z.record(z.string(), z.any()).default(() => ({})),
  reviewerNotes: z.string().default(""),
  reworkKeys: z.array(
    z.enum(["profile", "experience", "projects", "education", "skills_languages"]),
  ).default(() => []),
  reworkRound: z.number().default(0),
});

type WorkflowStateValue = {
  sharedBrief: string;
  keywordTargets: string[];
  drafts: Record<CvSectionKey, CvSectionDraft>;
  reviewerNotes: string;
  reworkKeys: CvSectionKey[];
  reworkRound: number;
};

function buildDraftsFromProfile(profile: Profile): Record<CvSectionKey, CvSectionDraft> {
  return {
    profile: {
      key: "profile",
      label: profile.cvSectionExtraction.sections.profile.label,
      sourceLatex: profile.cvSectionExtraction.sections.profile.sourceLatex,
      proposedLatex: profile.cvSectionExtraction.sections.profile.sourceLatex,
      rationale: "",
      status: "pending",
    },
    experience: {
      key: "experience",
      label: profile.cvSectionExtraction.sections.experience.label,
      sourceLatex: profile.cvSectionExtraction.sections.experience.sourceLatex,
      proposedLatex: profile.cvSectionExtraction.sections.experience.sourceLatex,
      rationale: "",
      status: "pending",
    },
    projects: {
      key: "projects",
      label: profile.cvSectionExtraction.sections.projects.label,
      sourceLatex: profile.cvSectionExtraction.sections.projects.sourceLatex,
      proposedLatex: profile.cvSectionExtraction.sections.projects.sourceLatex,
      rationale: "",
      status: "pending",
    },
    education: {
      key: "education",
      label: profile.cvSectionExtraction.sections.education.label,
      sourceLatex: profile.cvSectionExtraction.sections.education.sourceLatex,
      proposedLatex: profile.cvSectionExtraction.sections.education.sourceLatex,
      rationale: "",
      status: "pending",
    },
    skills_languages: {
      key: "skills_languages",
      label: profile.cvSectionExtraction.sections.skills_languages.label,
      sourceLatex: profile.cvSectionExtraction.sections.skills_languages.sourceLatex,
      proposedLatex: profile.cvSectionExtraction.sections.skills_languages.sourceLatex,
      rationale: "",
      status: "pending",
    },
  };
}

function getSeedDrafts(
  profile: Profile,
  currentRun: CvSectionGenerationRun | null | undefined,
): Record<CvSectionKey, CvSectionDraft> {
  const fallback = buildDraftsFromProfile(profile);

  if (!currentRun) {
    return fallback;
  }

  return {
    profile: currentRun.drafts.profile ?? fallback.profile,
    experience: currentRun.drafts.experience ?? fallback.experience,
    projects: currentRun.drafts.projects ?? fallback.projects,
    education: currentRun.drafts.education ?? fallback.education,
    skills_languages: currentRun.drafts.skills_languages ?? fallback.skills_languages,
  };
}

export async function runCvSectionWorkflow({
  provider,
  apiKey,
  model,
  profile,
  draft,
  templates,
  regenerateKeys,
  currentRun,
}: {
  provider: "google" | "groq";
  apiKey: string;
  model?: string;
  profile: Profile;
  draft: ApplicationDraft;
  templates: PromptTemplates;
  regenerateKeys?: CvSectionKey[];
  currentRun?: CvSectionGenerationRun | null;
}) {
  if (!canGenerateCvFromSections(profile.cvSectionExtraction)) {
    throw new Error("Resolve CV section extraction issues in Profile before generating CV sections.");
  }

  const baseDrafts = getSeedDrafts(profile, currentRun);
  const initialReworkKeys =
    regenerateKeys && regenerateKeys.length > 0 ? regenerateKeys : [...cvSectionKeyOrder];

  const plannerNode = async () => {
    const result = await generateObject({
      model: createModel(provider, apiKey, model),
      schema: cvSectionPlanSchema,
      prompt: buildCvSectionPlannerPrompt(templates.cvSectionPlanner, profile, draft),
      temperature: 0.3,
    });

    return {
      sharedBrief: result.object.sharedBrief.trim(),
      keywordTargets: result.object.keywordTargets.map((item) => item.trim()).filter(Boolean),
    };
  };

  const workerNode = async (state: WorkflowStateValue) => {
    const keys = state.reworkKeys.length > 0 ? state.reworkKeys : cvSectionKeyOrder;
    const generated = await Promise.all(
      keys.map(async (key) => {
        const section = profile.cvSectionExtraction.sections[key];
        const result = await generateObject({
          model: createModel(provider, apiKey, model),
          schema: cvSectionWorkerSchema,
          prompt: buildCvSectionWorkerPrompt(
            templates.cvSectionWorker,
            section,
            state.sharedBrief,
            state.keywordTargets,
            profile,
            draft,
          ),
          temperature: 0.35,
        });

        return [
          key,
          {
            ...state.drafts[key],
            sourceLatex: section.sourceLatex,
            proposedLatex: result.object.proposedLatex.trim(),
            rationale: result.object.rationale.trim(),
            status: "generated" as const,
          },
        ] as const;
      }),
    );

    return {
      drafts: {
        ...state.drafts,
        ...Object.fromEntries(generated),
      },
      reworkKeys: [],
    };
  };

  const reviewNode = async (state: WorkflowStateValue) => {
    const result = await generateObject({
      model: createModel(provider, apiKey, model),
      schema: cvSectionReviewerSchema,
      prompt: buildCvSectionReviewerPrompt(
        templates.cvSectionReviewer,
        state.drafts,
        state.sharedBrief,
        state.keywordTargets,
      ),
      temperature: 0.2,
    });

    const reworkKeys = state.reworkRound >= 1 ? [] : result.object.reworkKeys;

    return {
      reviewerNotes: result.object.reviewerNotes.trim(),
      reworkKeys,
    };
  };

  const bumpReworkRound = (state: WorkflowStateValue) => ({
    reworkRound: state.reworkRound + 1,
  });

  const finishNode = (state: WorkflowStateValue) => ({
    drafts: state.drafts,
  });

  const graph = new StateGraph(WorkflowState)
    .addNode("plan_shared_brief", plannerNode)
    .addNode("generate_sections", workerNode)
    .addNode("review_sections", reviewNode)
    .addNode("mark_rework", bumpReworkRound)
    .addNode("finish", finishNode)
    .addEdge(START, "plan_shared_brief")
    .addEdge("plan_shared_brief", "generate_sections")
    .addEdge("generate_sections", "review_sections")
    .addConditionalEdges(
      "review_sections",
      (state: WorkflowStateValue) =>
        state.reworkKeys.length > 0 && state.reworkRound < 1 ? "mark_rework" : "finish",
      ["mark_rework", "finish"],
    )
    .addEdge("mark_rework", "generate_sections")
    .addEdge("finish", END)
    .compile();

  const result = (await graph.invoke({
    sharedBrief: currentRun?.sharedBrief ?? "",
    keywordTargets: currentRun?.keywordTargets ?? [],
    drafts: baseDrafts,
    reviewerNotes: currentRun?.reviewerNotes ?? "",
    reworkKeys: initialReworkKeys,
    reworkRound: 0,
  })) as WorkflowStateValue;

  return {
    sharedBrief: result.sharedBrief,
    keywordTargets: result.keywordTargets,
    reviewerNotes: result.reviewerNotes,
    drafts: result.drafts,
    assembledLatex: assembleCvFromSections(profile.cvSectionExtraction, result.drafts),
    lastGeneratedAt: new Date().toISOString(),
  } satisfies CvSectionGenerationRun;
}
