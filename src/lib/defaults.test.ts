import { describe, expect, it } from "vitest";

import { createEmptyApplicationDraft, defaultSettings } from "@/lib/defaults";

describe("defaults", () => {
  it("uses gemini-3-flash as the default model", () => {
    expect(defaultSettings.defaultModel).toBe("gemini-3-flash");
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
  });
});
