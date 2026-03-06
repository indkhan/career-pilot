import { describe, expect, it } from "vitest";

import { createEmptyApplicationDraft, defaultArtifacts, defaultSettings } from "@/lib/defaults";
import { normalizeApplicationDraft } from "@/lib/workflow";

describe("defaults", () => {
  it("uses Groq Kimi K2 as the default model", () => {
    expect(defaultSettings.provider).toBe("groq");
    expect(defaultSettings.defaultModel).toBe("moonshotai/kimi-k2-instruct-0905");
  });

  it("creates drafts with all artifacts enabled by default", () => {
    const draft = createEmptyApplicationDraft("Acme", "Engineer");

    expect(draft.companyName).toBe("Acme");
    expect(draft.roleTitle).toBe("Engineer");
    expect(draft.toggles).toEqual({
      cv: true,
      coverLetter: true,
      email: true,
    });
    expect(draft.workflowStage).toBe("cv_discussion");
    expect(draft.pendingTransition).toBeNull();
    expect(draft.artifacts.cvLatex).toBe("");
    expect(draft.artifacts.cvPreviewDraftText).toBe("");
    expect(draft.artifacts.coverLetterPreviewDraftText).toBe("");
  });

  it("normalizes preview draft text from existing preview content", () => {
    const draft = normalizeApplicationDraft({
      id: "draft_1",
      artifacts: {
        ...defaultArtifacts,
        cvPreviewText: "Tailored CV preview",
        coverLetterPreviewText: "Tailored cover letter preview",
      },
    });

    expect(draft.artifacts.cvPreviewDraftText).toBe("Tailored CV preview");
    expect(draft.artifacts.coverLetterPreviewDraftText).toBe(
      "Tailored cover letter preview",
    );
  });
});
