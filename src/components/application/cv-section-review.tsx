"use client";

import { CheckCheck, LoaderCircle, RefreshCcw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cvSectionKeyOrder } from "@/lib/cv-sections";
import type { CvSectionGenerationRun, CvSectionKey } from "@/lib/types";

function isSectionApproved(status: CvSectionGenerationRun["drafts"][CvSectionKey]["status"]) {
  return status === "approved" || status === "edited";
}

export function hasApprovedCvSections(run: CvSectionGenerationRun | null | undefined) {
  if (!run) {
    return false;
  }

  return cvSectionKeyOrder.every((key) => isSectionApproved(run.drafts[key].status));
}

export function CvSectionReview({
  run,
  loadingAction,
  onDraftChange,
  onApprove,
  onRequestRework,
  onRegenerateAll,
  onAssemble,
}: {
  run: CvSectionGenerationRun;
  loadingAction: string | null;
  onDraftChange: (key: CvSectionKey, value: string) => void;
  onApprove: (key: CvSectionKey) => void;
  onRequestRework: (key: CvSectionKey) => Promise<void>;
  onRegenerateAll: () => Promise<void>;
  onAssemble: () => Promise<void>;
}) {
  const canAssemble = hasApprovedCvSections(run);

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] border border-white/10 bg-black/15 p-5">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-base font-semibold">Section review workspace</div>
            <div className="text-sm text-white/55">
              Review all five section drafts before the final CV is assembled and compiled.
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => void onRegenerateAll()}
              disabled={loadingAction === "cv-sections"}
            >
              {loadingAction === "cv-sections" ? <LoaderCircle className="animate-spin" /> : <RefreshCcw />}
              Regenerate all
            </Button>
            <Button onClick={() => void onAssemble()} disabled={!canAssemble || loadingAction === "cv-assemble"}>
              {loadingAction === "cv-assemble" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
              Assemble PDF
            </Button>
          </div>
        </div>
        <div className="rounded-[22px] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/72">
          <div className="mb-1 text-[11px] uppercase tracking-[0.24em] text-white/45">Reviewer notes</div>
          <div className="whitespace-pre-wrap">{run.reviewerNotes || "No reviewer notes yet."}</div>
        </div>
      </div>

      {cvSectionKeyOrder.map((key) => {
        const draft = run.drafts[key];

        return (
          <div key={key} className="rounded-[28px] border border-white/10 bg-black/15 p-5">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="text-base font-semibold">{draft.label}</div>
                  <Badge variant={isSectionApproved(draft.status) ? "default" : "secondary"}>
                    {draft.status}
                  </Badge>
                </div>
                <div className="text-sm text-white/55">{draft.rationale || "No rationale returned."}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => onApprove(key)}>
                  <CheckCheck />
                  Approve
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => void onRequestRework(key)}
                  disabled={loadingAction === `cv-rework-${key}` || loadingAction === "cv-sections"}
                >
                  {loadingAction === `cv-rework-${key}` ? <LoaderCircle className="animate-spin" /> : <RefreshCcw />}
                  Rework
                </Button>
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.24em] text-white/45">Original section</div>
                <Textarea className="min-h-52 font-mono text-xs" value={draft.sourceLatex} readOnly />
              </div>
              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.24em] text-white/45">Proposed section</div>
                <Textarea
                  className="min-h-52 font-mono text-xs"
                  value={draft.proposedLatex}
                  onChange={(event) => onDraftChange(key, event.target.value)}
                />
              </div>
            </div>
            <Separator className="my-4 bg-white/10" />
            <div className="text-xs text-white/45">
              Manual edits are kept and count as approved once you review them.
            </div>
          </div>
        );
      })}
    </div>
  );
}
