import { describe, expect, it } from "vitest";

import { precheckLatex, sanitizeLatexOutput } from "@/lib/latex";

describe("latex helpers", () => {
  it("strips markdown fences and leading prose", () => {
    const sanitized = sanitizeLatexOutput(
      "Here is the file:\n```latex\n\\documentclass{article}\n\\begin{document}\nHi\n\\end{document}\n```",
    );

    expect(sanitized.startsWith("\\documentclass{article}")).toBe(true);
    expect(sanitized.includes("```")).toBe(false);
  });

  it("rejects incomplete latex documents before compile", () => {
    const precheck = precheckLatex("\\documentclass{article}\n\\begin{document}\nHello");

    expect(precheck?.stage).toBe("precheck");
    expect(precheck?.error).toContain("\\end{document}");
  });
});
