"use client";

import { AlertTriangle, CheckCircle2, RefreshCcw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  canGenerateCvFromSections,
  cvSectionKeyOrder,
  getCvExtractionIssues,
  isCvSectionExtractionCurrent,
} from "@/lib/cv-sections";
import type { CvSectionExtractionState, CvSectionKey } from "@/lib/types";

export function CvSectionManager({
  baseCvLatex,
  extraction,
  isExtracting,
  onExtract,
  onSectionChange,
  onUnmatchedTargetChange,
  onResolveUnmatched,
}: {
  baseCvLatex: string;
  extraction: CvSectionExtractionState;
  isExtracting: boolean;
  onExtract: () => Promise<void>;
  onSectionChange: (key: CvSectionKey, value: string) => void;
  onUnmatchedTargetChange: (blockId: string, targetKey: CvSectionKey | null) => void;
  onResolveUnmatched: (
    blockId: string,
    resolution: "keep_static" | "moved_to_section",
    targetKey?: CvSectionKey | null,
  ) => void;
}) {
  const issues = getCvExtractionIssues(extraction);
  const isCurrent = isCvSectionExtractionCurrent(extraction, baseCvLatex);
  const ready = canGenerateCvFromSections(extraction) && isCurrent;

  return (
    <div className="space-y-5 rounded-[24px] border border-black/5 bg-black/[0.02] p-4 dark:border-white/8 dark:bg-white/[0.04]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-semibold">Canonical CV sections</div>
            <Badge>{ready ? "Ready for CV agents" : "Needs review"}</Badge>
            {!isCurrent && extraction.lastExtractedAt !== new Date(0).toISOString() ? (
              <Badge variant="secondary">Extraction outdated</Badge>
            ) : null}
          </div>
          <div className="text-xs text-[var(--muted)]">
            Extract once from the base CV, review any misses, then the CV agents work only on these stored blocks.
          </div>
        </div>
        <Button variant="secondary" onClick={() => void onExtract()} disabled={!baseCvLatex.trim() || isExtracting}>
          {isExtracting ? <RefreshCcw className="animate-spin" /> : <Sparkles />}
          {extraction.lastExtractedAt === new Date(0).toISOString() ? "Extract sections" : "Refresh extraction"}
        </Button>
      </div>

      {!ready ? (
        <div className="rounded-[20px] border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              {!isCurrent ? <div>Re-run extraction because the base CV changed after the last section snapshot.</div> : null}
              {issues.missingSections.length > 0 ? (
                <div>Missing required sections: {issues.missingSections.join(", ")}</div>
              ) : null}
              {issues.unresolvedBlocks.length > 0 ? (
                <div>Resolve or keep static {issues.unresolvedBlocks.length} unmatched block(s).</div>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-[20px] border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-950 dark:text-emerald-100">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-4" />
            All five section agents can use the current canonical CV slices.
          </div>
        </div>
      )}

      <div className="space-y-4">
        {cvSectionKeyOrder.map((key) => {
          const section = extraction.sections[key];
          return (
            <div
              key={key}
              className="rounded-[20px] border border-black/5 bg-white/75 p-4 dark:border-white/8 dark:bg-black/20"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">{section.label}</div>
                <Badge variant={section.status === "ready" ? "default" : "secondary"}>
                  {section.status}
                </Badge>
              </div>
              {section.unmatchedReason ? (
                <div className="mb-3 text-xs text-[var(--muted)]">{section.unmatchedReason}</div>
              ) : null}
              <Label htmlFor={`section-${key}`} className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">
                Exact LaTeX for this section
              </Label>
              <Textarea
                id={`section-${key}`}
                className="mt-2 min-h-44 font-mono text-xs"
                value={section.sourceLatex}
                onChange={(event) => onSectionChange(key, event.target.value)}
              />
            </div>
          );
        })}
      </div>

      {extraction.unmatchedBlocks.length > 0 ? (
        <div className="space-y-4">
          <div className="text-sm font-semibold">Unmatched blocks</div>
          {extraction.unmatchedBlocks.map((block) => (
            <div
              key={block.id}
              className="rounded-[20px] border border-black/5 bg-white/75 p-4 dark:border-white/8 dark:bg-black/20"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">{block.heading || "Unmatched block"}</div>
                <Badge variant={block.resolution === "unresolved" ? "secondary" : "default"}>
                  {block.resolution}
                </Badge>
              </div>
              <Textarea className="min-h-32 font-mono text-xs" value={block.latex} readOnly />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <select
                  className="flex h-10 rounded-full border border-black/10 bg-white px-4 text-sm outline-none dark:border-white/10 dark:bg-white/5"
                  value={block.targetKey ?? ""}
                  onChange={(event) =>
                    onUnmatchedTargetChange(
                      block.id,
                      (event.target.value || null) as CvSectionKey | null,
                    )
                  }
                >
                  <option value="">Select target section</option>
                  {cvSectionKeyOrder.map((key) => (
                    <option key={key} value={key}>
                      {extraction.sections[key].label}
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  onClick={() => onResolveUnmatched(block.id, "keep_static")}
                >
                  Keep static
                </Button>
                <Button
                  onClick={() => onResolveUnmatched(block.id, "moved_to_section", block.targetKey)}
                  disabled={!block.targetKey}
                >
                  Move to section
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
