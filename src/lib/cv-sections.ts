import { makeId } from "@/lib/utils";
import type {
  CanonicalCvSection,
  CvSectionDraft,
  CvSectionExtractionState,
  CvSectionKey,
  CvSectionTemplateSegment,
  UnmatchedCvBlock,
} from "@/lib/types";

const sectionLabels: Record<CvSectionKey, string> = {
  profile: "Profile",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills_languages: "Skills & Languages",
};

const sectionAliases: Record<CvSectionKey, string[]> = {
  profile: [
    "profile",
    "summary",
    "professional summary",
    "personal profile",
    "about",
    "about me",
    "career summary",
  ],
  experience: [
    "experience",
    "work experience",
    "professional experience",
    "employment",
    "employment history",
    "work history",
  ],
  projects: [
    "projects",
    "selected projects",
    "personal projects",
    "professional projects",
    "open source",
  ],
  education: ["education", "academic background", "academics", "studies"],
  skills_languages: [
    "skills",
    "technical skills",
    "core skills",
    "skills and languages",
    "skills & languages",
    "languages",
    "language",
  ],
};

const sectionKeys = Object.keys(sectionLabels) as CvSectionKey[];

function normalizeWhitespace(value: string) {
  return value.replace(/\r\n/g, "\n");
}

function normalizeHeading(value: string) {
  return value
    .toLowerCase()
    .replace(/\\[a-zA-Z]+\*?(?:\{[^}]*\})?/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLatex(latex: string) {
  return latex
    .replace(/%.*$/gm, "")
    .replace(/\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?(?:\{[^}]*\})?/g, " ")
    .replace(/[{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hashContent(input: string) {
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return `fnv1a_${(hash >>> 0).toString(16)}`;
}

export function createEmptyCanonicalSection(key: CvSectionKey): CanonicalCvSection {
  return {
    key,
    label: sectionLabels[key],
    sourceLatex: "",
    plainText: "",
    detectedHeadings: [],
    status: "needs_review",
    unmatchedReason: "Section not detected in base CV.",
  };
}

export function createEmptyCvSectionExtractionState(): CvSectionExtractionState {
  return {
    sections: {
      profile: createEmptyCanonicalSection("profile"),
      experience: createEmptyCanonicalSection("experience"),
      projects: createEmptyCanonicalSection("projects"),
      education: createEmptyCanonicalSection("education"),
      skills_languages: createEmptyCanonicalSection("skills_languages"),
    },
    unmatchedLatex: "",
    unmatchedBlocks: [],
    lastExtractedAt: new Date(0).toISOString(),
    sourceHash: "",
    template: [],
  };
}

function headingToKey(heading: string): CvSectionKey | null {
  const normalized = normalizeHeading(heading);

  for (const key of sectionKeys) {
    if (sectionAliases[key].some((alias) => normalized === alias || normalized.includes(alias))) {
      return key;
    }
  }

  return null;
}

function createUnmatchedBlock(heading: string, latex: string): UnmatchedCvBlock {
  return {
    id: makeId("cv_unmatched"),
    heading,
    latex,
    plainText: stripLatex(latex),
    resolution: "unresolved",
    targetKey: null,
  };
}

export function extractCvSectionsFromLatex(latex: string): CvSectionExtractionState {
  const normalizedLatex = normalizeWhitespace(latex);
  const state = createEmptyCvSectionExtractionState();
  const headingPattern = /\\section\*?(?:\[[^\]]*\])?\{([^}]*)\}/g;
  const matches = [...normalizedLatex.matchAll(headingPattern)];

  if (matches.length === 0) {
    const block = createUnmatchedBlock("Unrecognized document", normalizedLatex);
    return {
      ...state,
      unmatchedLatex: normalizedLatex,
      unmatchedBlocks: [block],
      lastExtractedAt: new Date().toISOString(),
      sourceHash: hashContent(normalizedLatex),
      template: [{ type: "unmatched", blockId: block.id }],
    };
  }

  const template: CvSectionTemplateSegment[] = [];
  const sections = { ...state.sections };
  const unmatchedBlocks: UnmatchedCvBlock[] = [];
  let lastIndex = 0;

  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const startIndex = match.index ?? 0;
    const endIndex = index + 1 < matches.length ? matches[index + 1].index ?? normalizedLatex.length : normalizedLatex.length;
    const leadingStatic = normalizedLatex.slice(lastIndex, startIndex);

    if (leadingStatic) {
      template.push({ type: "static", latex: leadingStatic });
    }

    const heading = match[1]?.trim() || "Unknown section";
    const blockLatex = normalizedLatex.slice(startIndex, endIndex);
    const key = headingToKey(heading);

    if (!key) {
      const block = createUnmatchedBlock(heading, blockLatex);
      unmatchedBlocks.push(block);
      template.push({ type: "unmatched", blockId: block.id });
    } else if (sections[key].sourceLatex.trim()) {
      const block = createUnmatchedBlock(heading, blockLatex);
      block.plainText = stripLatex(blockLatex);
      unmatchedBlocks.push(block);
      template.push({ type: "unmatched", blockId: block.id });
      sections[key] = {
        ...sections[key],
        unmatchedReason: `Multiple candidate blocks detected for ${sections[key].label}. Resolve manually.`,
        status: "needs_review",
      };
    } else {
      sections[key] = {
        key,
        label: sectionLabels[key],
        sourceLatex: blockLatex,
        plainText: stripLatex(blockLatex),
        detectedHeadings: [heading],
        status: "ready",
        unmatchedReason: "",
      };
      template.push({ type: "section", key });
    }

    lastIndex = endIndex;
  }

  const trailingStatic = normalizedLatex.slice(lastIndex);
  if (trailingStatic) {
    template.push({ type: "static", latex: trailingStatic });
  }

  return {
    sections,
    unmatchedLatex: unmatchedBlocks.map((block) => block.latex).join("\n\n"),
    unmatchedBlocks,
    lastExtractedAt: new Date().toISOString(),
    sourceHash: hashContent(normalizedLatex),
    template,
  };
}

export function normalizeCvSectionExtractionState(
  state: CvSectionExtractionState | undefined,
): CvSectionExtractionState {
  const fallback = createEmptyCvSectionExtractionState();

  if (!state) {
    return fallback;
  }

  const nextSections = { ...fallback.sections };

  for (const key of sectionKeys) {
    const current = state.sections?.[key];
    nextSections[key] = {
      ...fallback.sections[key],
      ...current,
      key,
      label: current?.label || sectionLabels[key],
      plainText: current?.plainText || stripLatex(current?.sourceLatex || ""),
      status: current?.sourceLatex?.trim() ? current.status ?? "ready" : "needs_review",
      unmatchedReason:
        current?.sourceLatex?.trim()
          ? current.unmatchedReason ?? ""
          : current?.unmatchedReason || fallback.sections[key].unmatchedReason,
      detectedHeadings: current?.detectedHeadings ?? [],
    };
  }

  return {
    sections: nextSections,
    unmatchedLatex: state.unmatchedLatex ?? "",
    unmatchedBlocks:
      state.unmatchedBlocks?.map((block) => ({
        ...block,
        plainText: block.plainText || stripLatex(block.latex),
        resolution: block.resolution ?? "unresolved",
        targetKey: block.targetKey ?? null,
      })) ?? [],
    lastExtractedAt: state.lastExtractedAt ?? fallback.lastExtractedAt,
    sourceHash: state.sourceHash ?? "",
    template: state.template ?? [],
  };
}

export function upsertCanonicalSection(
  state: CvSectionExtractionState,
  key: CvSectionKey,
  sourceLatex: string,
) {
  const normalized = normalizeWhitespace(sourceLatex);

  return {
    ...state,
    sections: {
      ...state.sections,
      [key]: {
        ...state.sections[key],
        sourceLatex: normalized,
        plainText: stripLatex(normalized),
        status: normalized.trim() ? "ready" : "needs_review",
        unmatchedReason: normalized.trim() ? "" : "Section content is empty.",
      },
    },
  };
}

export function resolveUnmatchedBlock(
  state: CvSectionExtractionState,
  blockId: string,
  resolution: UnmatchedCvBlock["resolution"],
  targetKey: CvSectionKey | null = null,
) {
  const block = state.unmatchedBlocks.find((item) => item.id === blockId);

  if (!block) {
    return state;
  }

  let nextState = state;

  if (resolution === "moved_to_section" && targetKey) {
    const separator = nextState.sections[targetKey].sourceLatex.trim() ? "\n\n" : "";
    nextState = upsertCanonicalSection(
      nextState,
      targetKey,
      `${nextState.sections[targetKey].sourceLatex}${separator}${block.latex}`.trim(),
    );
  }

  const unmatchedBlocks = nextState.unmatchedBlocks.map((item) =>
    item.id === blockId ? { ...item, resolution, targetKey } : item,
  );

  return {
    ...nextState,
    unmatchedBlocks,
    unmatchedLatex: unmatchedBlocks
      .filter((item) => item.resolution === "unresolved")
      .map((item) => item.latex)
      .join("\n\n"),
  };
}

export function getCvExtractionIssues(state: CvSectionExtractionState) {
  const missingSections = sectionKeys.filter(
    (key) => state.sections[key].status !== "ready" || !state.sections[key].sourceLatex.trim(),
  );
  const unresolvedBlocks = state.unmatchedBlocks.filter((block) => block.resolution === "unresolved");

  return {
    missingSections,
    unresolvedBlocks,
  };
}

export function canGenerateCvFromSections(state: CvSectionExtractionState) {
  const issues = getCvExtractionIssues(state);
  return issues.missingSections.length === 0 && issues.unresolvedBlocks.length === 0;
}

export function isCvSectionExtractionCurrent(
  state: CvSectionExtractionState,
  latex: string,
) {
  const normalizedLatex = normalizeWhitespace(latex).trim();

  if (!normalizedLatex) {
    return false;
  }

  return state.sourceHash === hashContent(normalizedLatex);
}

export function assembleCvFromSections(
  extraction: CvSectionExtractionState,
  drafts?: Partial<Record<CvSectionKey, Pick<CvSectionDraft, "proposedLatex">>>,
) {
  const unmatchedById = new Map(extraction.unmatchedBlocks.map((block) => [block.id, block]));

  return extraction.template
    .map((segment) => {
      if (segment.type === "static") {
        return segment.latex;
      }

      if (segment.type === "section") {
        return drafts?.[segment.key]?.proposedLatex ?? extraction.sections[segment.key].sourceLatex;
      }

      const block = unmatchedById.get(segment.blockId);
      if (!block || block.resolution === "moved_to_section") {
        return "";
      }

      return block.latex;
    })
    .join("");
}

export function summarizeCvSectionDrafts(
  drafts: Record<CvSectionKey, CvSectionDraft>,
) {
  return sectionKeys
    .map((key) => {
      const draft = drafts[key];
      return `${draft.label}\n${stripLatex(draft.proposedLatex)}`;
    })
    .join("\n\n");
}

export const cvSectionKeyOrder = sectionKeys;
