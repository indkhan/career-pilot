"use client";

import { Copy, Download, Eye, FileCode2, LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { ApplicationDraft } from "@/lib/types";

function downloadPdf(base64: string, filename: string) {
  const link = document.createElement("a");
  link.href = `data:application/pdf;base64,${base64}`;
  link.download = filename;
  link.click();
}

export function DocumentsPanel({
  draft,
  loadingAction,
  onDraftChange,
  onGenerateCvPreview,
  onGenerateCvLatex,
  onGenerateCoverPreview,
  onGenerateCoverLatex,
  onGenerateEmail,
  onPreviewOpen,
}: {
  draft: ApplicationDraft;
  loadingAction: string | null;
  onDraftChange: (draft: ApplicationDraft) => Promise<void>;
  onGenerateCvPreview: () => Promise<void>;
  onGenerateCvLatex: () => Promise<void>;
  onGenerateCoverPreview: () => Promise<void>;
  onGenerateCoverLatex: () => Promise<void>;
  onGenerateEmail: () => Promise<void>;
  onPreviewOpen: (kind: "cv" | "coverLetter" | null) => void;
}) {
  return (
    <Card className="border-white/8 bg-white/[0.04] text-white">
      <CardHeader>
        <CardTitle>Artifacts</CardTitle>
        <CardDescription className="text-white/55">
          Generate previews first. Generate LaTeX only after the preview looks right.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ArtifactCard
          title="CV"
          previewText={draft.artifacts.cvPreviewText}
          latex={draft.artifacts.cvLatex}
          compileError={draft.artifacts.cvCompileError}
          loadingPreview={loadingAction === "cv-preview"}
          loadingLatex={loadingAction === "cv-latex"}
          onPreviewChange={(value) =>
            onDraftChange({
              ...draft,
              artifacts: {
                ...draft.artifacts,
                cvPreviewText: value,
              },
            })
          }
          onLatexChange={(value) =>
            onDraftChange({
              ...draft,
              artifacts: {
                ...draft.artifacts,
                cvLatex: value,
              },
            })
          }
          onGeneratePreview={onGenerateCvPreview}
          onGenerateLatex={onGenerateCvLatex}
          onPreviewPdf={draft.artifacts.cvPdfBase64 ? () => onPreviewOpen("cv") : undefined}
          onDownload={
            draft.artifacts.cvPdfBase64
              ? () => downloadPdf(draft.artifacts.cvPdfBase64, `${draft.companyName}-cv.pdf`)
              : undefined
          }
        />

        {draft.toggles.coverLetter ? (
          <ArtifactCard
            title="Cover Letter"
            previewText={draft.artifacts.coverLetterPreviewText}
            latex={draft.artifacts.coverLetterLatex}
            compileError={draft.artifacts.coverLetterCompileError}
            loadingPreview={loadingAction === "cover-preview"}
            loadingLatex={loadingAction === "cover-latex"}
            onPreviewChange={(value) =>
              onDraftChange({
                ...draft,
                artifacts: {
                  ...draft.artifacts,
                  coverLetterPreviewText: value,
                },
              })
            }
            onLatexChange={(value) =>
              onDraftChange({
                ...draft,
                artifacts: {
                  ...draft.artifacts,
                  coverLetterLatex: value,
                },
              })
            }
            onGeneratePreview={onGenerateCoverPreview}
            onGenerateLatex={onGenerateCoverLatex}
            onPreviewPdf={
              draft.artifacts.coverLetterPdfBase64 ? () => onPreviewOpen("coverLetter") : undefined
            }
            onDownload={
              draft.artifacts.coverLetterPdfBase64
                ? () =>
                    downloadPdf(
                      draft.artifacts.coverLetterPdfBase64,
                      `${draft.companyName}-cover-letter.pdf`,
                    )
                : undefined
            }
          />
        ) : null}

        {draft.toggles.email ? (
          <div className="rounded-[28px] border border-white/10 bg-black/15 p-5">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-base font-semibold">Email</div>
                <div className="text-sm text-white/55">Plain text only, ready to paste.</div>
              </div>
              <Button onClick={() => void onGenerateEmail()} disabled={loadingAction === "email"}>
                {loadingAction === "email" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                Generate email
              </Button>
            </div>
            <Textarea
              className="min-h-48"
              value={draft.artifacts.emailText}
              onChange={(event) =>
                void onDraftChange({
                  ...draft,
                  artifacts: {
                    ...draft.artifacts,
                    emailText: event.target.value,
                  },
                })
              }
            />
            <div className="mt-3 flex justify-end">
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(draft.artifacts.emailText);
                  toast.success("Email copied.");
                }}
                disabled={!draft.artifacts.emailText}
              >
                <Copy />
                Copy email
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ArtifactCard({
  title,
  previewText,
  latex,
  compileError,
  loadingPreview,
  loadingLatex,
  onPreviewChange,
  onLatexChange,
  onGeneratePreview,
  onGenerateLatex,
  onPreviewPdf,
  onDownload,
}: {
  title: string;
  previewText: string;
  latex: string;
  compileError: string;
  loadingPreview: boolean;
  loadingLatex: boolean;
  onPreviewChange: (value: string) => void;
  onLatexChange: (value: string) => void;
  onGeneratePreview: () => Promise<void>;
  onGenerateLatex: () => Promise<void>;
  onPreviewPdf?: () => void;
  onDownload?: () => void;
}) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-black/15 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-base font-semibold">{title}</div>
          <div className="text-sm text-white/55">
            Preview text first, then generate and compile LaTeX.
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void onGeneratePreview()} disabled={loadingPreview}>
            {loadingPreview ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
            Preview
          </Button>
          <Button onClick={() => void onGenerateLatex()} disabled={!previewText || loadingLatex}>
            {loadingLatex ? <LoaderCircle className="animate-spin" /> : <FileCode2 />}
            Make LaTeX
          </Button>
          {onPreviewPdf ? (
            <Button variant="secondary" onClick={onPreviewPdf}>
              <Eye />
              PDF
            </Button>
          ) : null}
          {onDownload ? (
            <Button variant="ghost" onClick={onDownload}>
              <Download />
            </Button>
          ) : null}
        </div>
      </div>
      <Separator className="my-4 bg-white/10" />
      <div className="space-y-4">
        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.24em] text-white/45">Preview text</div>
          <Textarea className="min-h-40" value={previewText} onChange={(event) => onPreviewChange(event.target.value)} />
        </div>
        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.24em] text-white/45">LaTeX</div>
          <Textarea className="min-h-40 font-mono text-xs" value={latex} onChange={(event) => onLatexChange(event.target.value)} />
        </div>
        {compileError ? (
          <div className="rounded-[22px] border border-rose-400/20 bg-rose-400/8 px-4 py-3 text-sm text-rose-200">
            Compile error: {compileError}
          </div>
        ) : null}
      </div>
    </div>
  );
}
