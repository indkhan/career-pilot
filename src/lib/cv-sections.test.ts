import { describe, expect, it } from "vitest";

import {
  assembleCvFromSections,
  canGenerateCvFromSections,
  extractCvSectionsFromLatex,
  resolveUnmatchedBlock,
} from "@/lib/cv-sections";

const sampleLatex = String.raw`\documentclass{article}
\begin{document}
\section{Professional Summary}
Profile block.
\section{Work Experience}
Experience block.
\section{Projects}
Projects block.
\section{Education}
Education block.
\section{Languages}
Languages block.
\section{Awards}
Awards block.
\end{document}`;

describe("cv section helpers", () => {
  it("extracts common heading variants into canonical sections", () => {
    const extraction = extractCvSectionsFromLatex(sampleLatex);

    expect(extraction.sections.profile.sourceLatex).toContain("Professional Summary");
    expect(extraction.sections.experience.sourceLatex).toContain("Work Experience");
    expect(extraction.sections.projects.sourceLatex).toContain("Projects");
    expect(extraction.sections.education.sourceLatex).toContain("Education");
    expect(extraction.sections.skills_languages.sourceLatex).toContain("Languages");
    expect(extraction.unmatchedBlocks).toHaveLength(1);
    expect(extraction.unmatchedBlocks[0].heading).toBe("Awards");
    expect(canGenerateCvFromSections(extraction)).toBe(false);
  });

  it("allows unmatched blocks to stay static while canonical sections remain generatable", () => {
    const extraction = extractCvSectionsFromLatex(sampleLatex);
    const resolved = resolveUnmatchedBlock(
      extraction,
      extraction.unmatchedBlocks[0].id,
      "keep_static",
    );

    expect(canGenerateCvFromSections(resolved)).toBe(true);

    const assembled = assembleCvFromSections(resolved);
    expect(assembled).toContain("\\section{Awards}");
  });

  it("omits moved unmatched blocks from the assembled latex", () => {
    const extraction = extractCvSectionsFromLatex(sampleLatex);
    const moved = resolveUnmatchedBlock(
      extraction,
      extraction.unmatchedBlocks[0].id,
      "moved_to_section",
      "projects",
    );

    const assembled = assembleCvFromSections(moved);
    expect(assembled.match(/\\section\{Awards\}/g)).toHaveLength(1);
    expect(moved.sections.projects.sourceLatex).toContain("\\section{Awards}");
  });
});
