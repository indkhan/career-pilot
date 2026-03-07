"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  CheckCheck,
  Copy,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  Mail,
  RefreshCcw,
  SendHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { CvSectionReview, hasApprovedCvSections } from "@/components/application/cv-section-review";
import { DocumentPreview } from "@/components/application/document-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApplicationsStore, useProfileStore, useSettingsStore } from "@/lib/storage";
import {
  assembleCvSections,
  base64ToPdfUrl,
  compileLatex,
  generateCvSections,
  fetchProviderModels,
  generateLatexArtifact,
  generateTextArtifact,
  repairLatex,
  sendApplicationChat,
} from "@/lib/client-api";
import {
  canGenerateCvFromSections,
  isCvSectionExtractionCurrent,
  summarizeCvSectionDrafts,
} from "@/lib/cv-sections";
import type { ApplicationDraft, ChatMessage, CvSectionKey, WorkflowStage } from "@/lib/types";
import { cn, formatDate, makeId } from "@/lib/utils";
import {
  getDiscussionStageLabel,
  getDraftModelConfig,
  getNextStageAfterCoverLetter,
  getNextStageAfterCv,
  getStageDescription,
  normalizeApplicationDraft,
} from "@/lib/workflow";

type PreviewKind = "cv" | "coverLetter";
type StepKey = "cv" | "coverLetter" | "email";
type StepStatus = "pending" | "active" | "complete";

const stageOrder: WorkflowStage[] = [
  "cv_discussion",
  "cv_preview_review",
  "cv_pdf_review",
  "cover_letter_discussion",
  "cover_letter_preview_review",
  "cover_letter_pdf_review",
  "email_discussion",
  "complete",
];

function downloadPdf(base64: string, filename: string) {
  const link = document.createElement("a");
  link.href = `data:application/pdf;base64,${base64}`;
  link.download = filename;
  link.click();
}

function downloadTextFile(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function getStepStatus(stage: WorkflowStage, step: StepKey): StepStatus {
  const currentIndex = stageOrder.indexOf(stage);
  const ranges: Record<StepKey, [number, number]> = {
    cv: [0, 2],
    coverLetter: [3, 5],
    email: [6, 6],
  };
  const [start, end] = ranges[step];

  if (currentIndex < start) return "pending";
  if (currentIndex > end || stage === "complete") return "complete";
  return "active";
}

function appendAssistantMessage(draft: ApplicationDraft, content: string): ApplicationDraft {
  if (!content.trim()) {
    return draft;
  }

  return {
    ...draft,
    messages: [
      ...draft.messages,
      {
        id: makeId("msg"),
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

function getPreviewValues(draft: ApplicationDraft, kind: PreviewKind) {
  if (kind === "cv") {
    return {
      previewText: draft.artifacts.cvPreviewText,
      draftText: draft.artifacts.cvPreviewDraftText,
      pdfBase64: draft.artifacts.cvPdfBase64,
      compileError: draft.artifacts.cvCompileError,
      latex: draft.artifacts.cvLatex,
    };
  }

  return {
    previewText: draft.artifacts.coverLetterPreviewText,
    draftText: draft.artifacts.coverLetterPreviewDraftText,
    pdfBase64: draft.artifacts.coverLetterPdfBase64,
    compileError: draft.artifacts.coverLetterCompileError,
    latex: draft.artifacts.coverLetterLatex,
  };
}

function getNextStageMessage(stage: WorkflowStage) {
  switch (stage) {
    case "cover_letter_discussion":
      return "CV is done. Next, let's talk through the cover letter before generating it.";
    case "email_discussion":
      return "The document stage is done. Next, let's write the application email.";
    case "complete":
      return "Everything you selected is complete. You can download the PDFs here and reopen this draft anytime for revisions.";
    default:
      return "";
  }
}

function getDiscussionResetMessage(kind: PreviewKind) {
  return kind === "cv"
    ? "Okay, let's revise the CV strategy. Tell me what should change before we generate again."
    : "Okay, let's revise the cover letter strategy before we generate another version.";
}

function sameModelList(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function StageChip({
  label,
  status,
}: {
  label: string;
  status: StepStatus;
}) {
  return (
    <div
      className={cn(
        "rounded-full border px-3 py-2 text-xs font-medium uppercase tracking-[0.22em]",
        status === "active" &&
          "border-amber-300/35 bg-amber-300/12 text-amber-100 shadow-[0_0_0_1px_rgba(251,191,36,0.12)]",
        status === "complete" && "border-emerald-400/25 bg-emerald-400/12 text-emerald-100",
        status === "pending" && "border-white/10 bg-white/[0.04] text-white/52",
      )}
    >
      {label}
    </div>
  );
}

function ThreadBubble({
  message,
  isLoading,
}: {
  message: ChatMessage;
  isLoading?: boolean;
}) {
  const isAssistant = message.role === "assistant";

  return (
    <div className={cn("flex", isAssistant ? "justify-start" : "justify-end")}>
      <div
        className={cn(
          "max-w-[92%] rounded-[28px] border px-4 py-4 sm:max-w-[85%]",
          isAssistant
            ? "border-white/10 bg-white/[0.055] text-white"
            : "border-amber-300/25 bg-amber-300 text-stone-950 shadow-[0_20px_60px_-36px_rgba(251,191,36,0.95)]",
        )}
      >
        <div className="mb-2 text-[11px] uppercase tracking-[0.24em] opacity-60">
          {isAssistant ? "Assistant" : "You"}
        </div>
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-white/72">
            <LoaderCircle className="size-4 animate-spin" />
            Thinking...
          </div>
        ) : (
          <div className="whitespace-pre-wrap text-sm leading-6">{message.content}</div>
        )}
      </div>
    </div>
  );
}

function ThreadCard({
  badge,
  title,
  description,
  children,
  className,
}: {
  badge: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[32px] border border-white/10 bg-white/[0.045] p-5 text-white shadow-[0_24px_80px_-56px_rgba(0,0,0,0.8)]",
        className,
      )}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Badge>{badge}</Badge>
          <div className="text-xl font-semibold tracking-tight">{title}</div>
          {description ? <p className="max-w-2xl text-sm text-white/62">{description}</p> : null}
        </div>
      </div>
      {children}
    </div>
  );
}

export function ApplicationWorkspace({ applicationId }: { applicationId: string }) {
  const { applications, save, isReady: appsReady } = useApplicationsStore();
  const { profile, isReady: profileReady } = useProfileStore();
  const { settings, isReady: settingsReady } = useSettingsStore();
  const [draft, setDraft] = useState<ApplicationDraft | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<PreviewKind | null>(null);
  const [pdfUrls, setPdfUrls] = useState({ cv: "", coverLetter: "" });
  const [showFullJobDescription, setShowFullJobDescription] = useState(false);
  const [previewEditors, setPreviewEditors] = useState({
    cv: "",
    coverLetter: "",
  });
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);

  const ready = appsReady && profileReady && settingsReady;

  useEffect(() => {
    if (!appsReady) {
      return;
    }

    const nextDraft = applications.find((application) => application.id === applicationId);
    setDraft(nextDraft ? normalizeApplicationDraft(nextDraft) : null);
  }, [applicationId, applications, appsReady]);

  useEffect(() => {
    const nextUrls = {
      cv: draft?.artifacts.cvPdfBase64 ? base64ToPdfUrl(draft.artifacts.cvPdfBase64) : "",
      coverLetter: draft?.artifacts.coverLetterPdfBase64
        ? base64ToPdfUrl(draft.artifacts.coverLetterPdfBase64)
        : "",
    };
    setPdfUrls(nextUrls);

    return () => {
      if (nextUrls.cv) URL.revokeObjectURL(nextUrls.cv);
      if (nextUrls.coverLetter) URL.revokeObjectURL(nextUrls.coverLetter);
    };
  }, [draft?.artifacts.coverLetterPdfBase64, draft?.artifacts.cvPdfBase64]);

  useEffect(() => {
    if (!draft) {
      return;
    }

    setPreviewEditors({
      cv: draft.artifacts.cvPreviewDraftText,
      coverLetter: draft.artifacts.coverLetterPreviewDraftText,
    });
  }, [draft]);

  useEffect(() => {
    const container = threadRef.current;
    if (!container) {
      return;
    }

    requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [
    draft?.messages,
    draft?.workflowStage,
    draft?.pendingTransition,
    draft?.artifacts.cvPreviewText,
    draft?.artifacts.coverLetterPreviewText,
    draft?.artifacts.cvPdfBase64,
    draft?.artifacts.coverLetterPdfBase64,
    draft?.artifacts.emailText,
    loadingAction,
  ]);

  const selectedOutputs = useMemo(
    () =>
      draft
        ? ([
            draft.toggles.cv ? "CV" : null,
            draft.toggles.coverLetter ? "Cover letter" : null,
            draft.toggles.email ? "Email" : null,
          ].filter(Boolean) as string[])
        : [],
    [draft],
  );

  const hasAssistantReply = useMemo(
    () => draft?.messages.some((message) => message.role === "assistant" && message.content.trim()) ?? false,
    [draft?.messages],
  );
  const modelConfig = draft ? getDraftModelConfig(draft, settings) : null;
  const activeApiKey = modelConfig?.apiKey ?? "";

  const stageLabel = draft ? getDiscussionStageLabel(draft.workflowStage) : "";
  const stageDescription = draft ? getStageDescription(draft.workflowStage) : "";

  async function persist(next: ApplicationDraft) {
    setDraft(next);
    await save(next);
  }

  useEffect(() => {
    if (!draft) {
      return;
    }

    const currentDraft = draft;
    const currentProvider = currentDraft.providerOverride ?? settings.provider;
    const currentModel = currentDraft.modelOverride || settings.defaultModel;
    const apiKey =
      currentProvider === "groq" ? settings.groqApiKey : settings.googleApiKey;
    if (!apiKey.trim()) {
      const fallbackModels = [currentModel];
      setAvailableModels((current) =>
        sameModelList(current, fallbackModels) ? current : fallbackModels,
      );
      setLoadingModels(false);
      return;
    }

    let cancelled = false;

    async function loadModels() {
      try {
        setLoadingModels(true);
        const result = await fetchProviderModels({
          provider: currentProvider,
          apiKey,
        });
        if (cancelled) return;
        setAvailableModels((current) =>
          sameModelList(current, result.models) ? current : result.models,
        );
        if (
          !currentModel ||
          !result.models.includes(currentModel)
        ) {
          const nextDraft = {
            ...currentDraft,
            modelOverride: result.defaultModel,
          };
          setDraft(nextDraft);
          await save(nextDraft);
        }
      } catch {
        if (!cancelled) {
          const fallbackModels = [currentModel];
          setAvailableModels((current) =>
            sameModelList(current, fallbackModels) ? current : fallbackModels,
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingModels(false);
        }
      }
    }

    void loadModels();

    return () => {
      cancelled = true;
    };
  }, [
    draft,
    save,
    settings.defaultModel,
    settings.googleApiKey,
    settings.groqApiKey,
    settings.provider,
  ]);

  async function sendMessage(content: string) {
    if (!draft || !content.trim()) return;

    if (!activeApiKey || !modelConfig) {
      toast.error("Add a provider key in Profile first.");
      return;
    }

    const userContent = content.trim();
    const userMessage: ChatMessage = {
      id: makeId("msg"),
      role: "user",
      content: userContent,
      createdAt: new Date().toISOString(),
    };
    const assistantMessage: ChatMessage = {
      id: makeId("msg"),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };
    const optimistic = {
      ...draft,
      pendingTransition: null,
      messages: [...draft.messages, userMessage, assistantMessage],
    };

    try {
      setLoadingAction("chat");
      await persist(optimistic);
      setChatInput("");

      const response = await sendApplicationChat({
        provider: modelConfig.provider,
        apiKey: activeApiKey,
        model: modelConfig.model,
        profile,
        draft: optimistic,
        templates: settings.promptTemplates,
        messages: optimistic.messages,
      });

      await persist({
        ...optimistic,
        pendingTransition: response.transition,
        messages: optimistic.messages.map((message) =>
          message.id === assistantMessage.id ? { ...message, content: response.text } : message,
        ),
      });
    } catch (error) {
      await persist({
        ...optimistic,
        messages: optimistic.messages.map((message) =>
          message.id === assistantMessage.id
            ? {
                ...message,
                content: "I hit an error while responding. Try sending that again.",
              }
            : message,
        ),
      });
      toast.error(error instanceof Error ? error.message : "Chat failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function savePreviewDraft(kind: PreviewKind, value: string) {
    if (!draft) return;

    await persist({
      ...draft,
      artifacts:
        kind === "cv"
          ? {
              ...draft.artifacts,
              cvPreviewDraftText: value,
            }
          : {
              ...draft.artifacts,
              coverLetterPreviewDraftText: value,
            },
    });
    toast.success("Preview edits saved.");
  }

  async function runTextGenerator(
    actionKey: string,
    route: string,
    artifactKey: "cvPreviewText" | "coverLetterPreviewText" | "emailText",
  ) {
    if (!draft || !activeApiKey || !modelConfig) {
      toast.error("Add a provider key in Profile first.");
      return;
    }

    try {
      setLoadingAction(actionKey);
      const result = await generateTextArtifact(route, {
        provider: modelConfig.provider,
        apiKey: activeApiKey,
        model: modelConfig.model,
        profile,
        draft,
        templates: settings.promptTemplates,
      });

      const nextArtifacts =
        artifactKey === "cvPreviewText"
          ? {
              ...draft.artifacts,
              cvPreviewText: result.text,
              cvPreviewDraftText: result.text,
              cvLatex: "",
              cvPdfBase64: "",
              cvCompileError: "",
              cvRepairLatex: "",
              cvGenerationElapsedMs: 0,
            }
          : artifactKey === "coverLetterPreviewText"
            ? {
                ...draft.artifacts,
                coverLetterPreviewText: result.text,
                coverLetterPreviewDraftText: result.text,
                coverLetterLatex: "",
                coverLetterPdfBase64: "",
                coverLetterCompileError: "",
                coverLetterRepairLatex: "",
                coverLetterGenerationElapsedMs: 0,
              }
            : {
                ...draft.artifacts,
                emailText: result.text,
              };

      await persist({
        ...draft,
        pendingTransition: null,
        artifacts: nextArtifacts,
        workflowStage:
          route === "/api/ai/generate-cv-preview"
            ? "cv_preview_review"
            : route === "/api/ai/generate-cover-letter-preview"
              ? "cover_letter_preview_review"
              : draft.workflowStage,
      });
      toast.success("Generated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function runCvSectionGeneration(
    regenerateKeys?: CvSectionKey[],
    actionKey = regenerateKeys?.length ? `cv-rework-${regenerateKeys[0]}` : "cv-sections",
  ) {
    if (!draft || !activeApiKey || !modelConfig) {
      toast.error("Add a provider key in Profile first.");
      return;
    }

    if (
      !canGenerateCvFromSections(profile.cvSectionExtraction) ||
      !isCvSectionExtractionCurrent(profile.cvSectionExtraction, profile.baseCvLatex)
    ) {
      toast.error("Resolve CV section extraction issues in Profile first.");
      return;
    }

    try {
      setLoadingAction(actionKey);
      const run = await generateCvSections({
        provider: modelConfig.provider,
        apiKey: activeApiKey,
        model: modelConfig.model,
        profile,
        draft,
        templates: settings.promptTemplates,
        regenerateKeys,
        currentRun: draft.artifacts.cvSectionRun,
      });

      const previewText = summarizeCvSectionDrafts(run.drafts);

      await persist({
        ...draft,
        pendingTransition: null,
        workflowStage: "cv_preview_review",
        artifacts: {
          ...draft.artifacts,
          cvSectionRun: run,
          cvPreviewText: previewText,
          cvPreviewDraftText: previewText,
          cvLatex: "",
          cvPdfBase64: "",
          cvCompileError: "",
          cvRepairLatex: "",
          cvGenerationElapsedMs: 0,
        },
      });
      toast.success("CV section drafts ready.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "CV section generation failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  function updateCvSectionDraft(key: CvSectionKey, value: string) {
    if (!draft?.artifacts.cvSectionRun) {
      return;
    }

    const nextRun = {
      ...draft.artifacts.cvSectionRun,
      drafts: {
        ...draft.artifacts.cvSectionRun.drafts,
        [key]: {
          ...draft.artifacts.cvSectionRun.drafts[key],
          proposedLatex: value,
          status: "edited" as const,
        },
      },
    };

    void persist({
      ...draft,
      artifacts: {
        ...draft.artifacts,
        cvSectionRun: nextRun,
        cvPreviewText: summarizeCvSectionDrafts(nextRun.drafts),
        cvPreviewDraftText: summarizeCvSectionDrafts(nextRun.drafts),
      },
    });
  }

  function approveCvSection(key: CvSectionKey) {
    if (!draft?.artifacts.cvSectionRun) {
      return;
    }

    const current = draft.artifacts.cvSectionRun.drafts[key];
    const status =
      current.status === "edited" || current.proposedLatex !== current.sourceLatex ? "edited" : "approved";
    const nextRun = {
      ...draft.artifacts.cvSectionRun,
      drafts: {
        ...draft.artifacts.cvSectionRun.drafts,
        [key]: {
          ...current,
          status,
        },
      },
    };

    void persist({
      ...draft,
      artifacts: {
        ...draft.artifacts,
        cvSectionRun: nextRun,
      },
    });
  }

  async function assembleCvPdf() {
    if (!draft?.artifacts.cvSectionRun || !activeApiKey || !modelConfig) {
      toast.error("Generate CV sections first.");
      return;
    }

    if (!hasApprovedCvSections(draft.artifacts.cvSectionRun)) {
      toast.error("Approve all five CV sections before assembly.");
      return;
    }

    try {
      setLoadingAction("cv-assemble");
      const result = await assembleCvSections({
        provider: modelConfig.provider,
        apiKey: activeApiKey,
        model: modelConfig.model,
        profile,
        draft,
        templates: settings.promptTemplates,
        run: draft.artifacts.cvSectionRun,
      });

      await persist({
        ...draft,
        pendingTransition: null,
        workflowStage: "cv_pdf_review",
        artifacts: {
          ...draft.artifacts,
          cvSectionRun: result.sectionRun,
          cvLatex: result.latex,
          cvPdfBase64: result.pdfBase64 ?? "",
          cvCompileError: result.compileError ?? "",
          cvRepairLatex: result.repairLatex ?? "",
          cvGenerationElapsedMs: result.elapsedMs ?? 0,
        },
      });

      if (!result.pdfBase64) {
        toast.error("LaTeX assembled, but PDF compilation failed.");
      } else {
        toast.success("CV PDF ready.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "CV assembly failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function compileWithRepair(kind: PreviewKind, latex: string) {
    const currentModelConfig = modelConfig;

    try {
      const compiled = await compileLatex(latex);
      return { latex: compiled.sanitizedLatex || latex, base64: compiled.base64, error: "", repairLatex: "", elapsedMs: 0 };
    } catch (error) {
      const rawError = error instanceof Error ? error.message : "Compilation failed.";
      try {
        if (!currentModelConfig || !activeApiKey) {
          throw new Error("Missing provider configuration for LaTeX repair.");
        }
        const repaired = await repairLatex({
          provider: currentModelConfig.provider,
          apiKey: activeApiKey,
          model: currentModelConfig.model,
          latex,
          error: rawError,
          baseCvLatex: kind === "cv" ? profile.baseCvLatex : "",
          templates: settings.promptTemplates,
        });
        const compiled = await compileLatex(repaired.latex);
        return {
          latex: compiled.sanitizedLatex || repaired.latex,
          base64: compiled.base64,
          error: "",
          repairLatex: repaired.latex,
          elapsedMs: repaired.elapsedMs ?? 0,
        };
      } catch (repairError) {
        const repairMessage =
          repairError instanceof Error ? repairError.message : "LaTeX repair failed.";
        return { latex, base64: "", error: `${rawError}\n\n${repairMessage}`, repairLatex: "", elapsedMs: 0 };
      }
    }
  }

  async function runLatexGenerator(actionKey: string, route: string, kind: PreviewKind) {
    if (!draft || !activeApiKey || !modelConfig) {
      toast.error("Add a provider key in Profile first.");
      return;
    }

    const editorText =
      kind === "cv" ? previewEditors.cv.trim() : previewEditors.coverLetter.trim();

    if (!editorText) {
      toast.error("Preview text is empty.");
      return;
    }

    const generationDraft: ApplicationDraft =
      kind === "cv"
        ? {
            ...draft,
            artifacts: {
              ...draft.artifacts,
              cvPreviewText: editorText,
              cvPreviewDraftText: editorText,
            },
          }
        : {
            ...draft,
            artifacts: {
              ...draft.artifacts,
              coverLetterPreviewText: editorText,
              coverLetterPreviewDraftText: editorText,
            },
          };

    try {
      setLoadingAction(actionKey);
      const result = await generateLatexArtifact(route, {
        provider: modelConfig.provider,
        apiKey: activeApiKey,
        model: modelConfig.model,
        profile,
        draft: generationDraft,
        templates: settings.promptTemplates,
      });

      const compiled =
        kind === "cv"
          ? {
              latex: result.latex,
              base64: result.pdfBase64 ?? "",
              error: result.compileError ?? "",
              repairLatex: result.repairLatex ?? "",
              elapsedMs: result.elapsedMs ?? 0,
            }
          : await compileWithRepair(kind, result.latex);

      await persist({
        ...generationDraft,
        pendingTransition: null,
        workflowStage: kind === "cv" ? "cv_pdf_review" : "cover_letter_pdf_review",
        artifacts:
          kind === "cv"
            ? {
                ...generationDraft.artifacts,
                cvLatex: compiled.latex,
                cvPdfBase64: compiled.base64,
                cvCompileError: compiled.error,
                cvRepairLatex: compiled.repairLatex ?? "",
                cvGenerationElapsedMs: compiled.elapsedMs ?? 0,
              }
            : {
                ...generationDraft.artifacts,
                coverLetterLatex: compiled.latex,
                coverLetterPdfBase64: compiled.base64,
                coverLetterCompileError: compiled.error,
                coverLetterRepairLatex: compiled.repairLatex ?? "",
                coverLetterGenerationElapsedMs: compiled.elapsedMs ?? 0,
              },
      });

      if (!compiled.base64) {
        toast.error("LaTeX generated, but PDF compilation failed.");
      } else {
        toast.success("PDF ready.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function markCurrentStageDone() {
    if (!draft) return;

    const nextStage =
      draft.workflowStage === "cv_pdf_review"
        ? getNextStageAfterCv(draft.toggles)
        : draft.workflowStage === "cover_letter_pdf_review"
          ? getNextStageAfterCoverLetter(draft.toggles)
          : draft.workflowStage === "email_discussion"
            ? "complete"
            : draft.workflowStage;

    const withNote = appendAssistantMessage(
      {
        ...draft,
        pendingTransition: null,
        workflowStage: nextStage,
        status: nextStage === "complete" ? "ready" : draft.status,
      },
      getNextStageMessage(nextStage),
    );

    await persist(withNote);
  }

  async function moveBackToDiscussion(kind: PreviewKind) {
    if (!draft) return;

    const nextDraft = appendAssistantMessage(
      kind === "cv"
        ? {
            ...draft,
            pendingTransition: null,
            workflowStage: "cv_discussion",
            artifacts: {
              ...draft.artifacts,
              cvSectionRun: null,
              cvPreviewText: "",
              cvPreviewDraftText: "",
              cvLatex: "",
              cvPdfBase64: "",
              cvCompileError: "",
              cvRepairLatex: "",
              cvGenerationElapsedMs: 0,
            },
          }
        : {
            ...draft,
            pendingTransition: null,
            workflowStage: "cover_letter_discussion",
          },
      getDiscussionResetMessage(kind),
    );

    await persist(nextDraft);
  }

  async function copyEmail() {
    if (!draft?.artifacts.emailText) return;

    try {
      await navigator.clipboard.writeText(draft.artifacts.emailText);
      toast.success("Email copied.");
    } catch {
      toast.error("Copy failed.");
    }
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="size-8 animate-spin text-amber-400" />
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <div className="text-lg font-semibold">Application not found.</div>
        <Link href="/">
          <Button>Back to dashboard</Button>
        </Link>
      </div>
    );
  }

  const cvStep = draft.toggles.cv ? getStepStatus(draft.workflowStage, "cv") : null;
  const coverLetterStep = draft.toggles.coverLetter
    ? getStepStatus(draft.workflowStage, "coverLetter")
    : null;
  const emailStep = draft.toggles.email ? getStepStatus(draft.workflowStage, "email") : null;
  const activePdfUrl = previewKind === "cv" ? pdfUrls.cv : pdfUrls.coverLetter;
  const isChatLoading = loadingAction === "chat";
  const cvPreview = getPreviewValues(draft, "cv");
  const coverLetterPreview = getPreviewValues(draft, "coverLetter");
  const cvSectionsReady =
    canGenerateCvFromSections(profile.cvSectionExtraction) &&
    isCvSectionExtractionCurrent(profile.cvSectionExtraction, profile.baseCvLatex);

  return (
    <>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.18),transparent_22%),linear-gradient(180deg,#080a0f,#11141d)] text-white">
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-[36px] border border-white/8 bg-[#0b0e14]/92 shadow-[0_30px_120px_-70px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
            <header className="border-b border-white/8 px-5 py-5 sm:px-8">
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-3">
                    <Link
                      href="/"
                      className="inline-flex items-center gap-2 text-sm text-white/60 transition hover:text-white"
                    >
                      <ArrowLeft className="size-4" />
                      Dashboard
                    </Link>
                    <div className="space-y-1">
                      <div className="text-[11px] uppercase tracking-[0.28em] text-white/42">
                        Application thread
                      </div>
                      <h1 className="font-display text-3xl tracking-tight">
                        {draft.companyName} / {draft.roleTitle}
                      </h1>
                      <p className="text-sm text-white/58">
                        Updated {formatDate(draft.updatedAt)} / {stageLabel}: {stageDescription}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selectedOutputs.map((output) => (
                      <Badge key={output}>{output}</Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {draft.toggles.cv ? <StageChip label="CV" status={cvStep ?? "pending"} /> : null}
                  {draft.toggles.coverLetter ? (
                    <StageChip label="Cover Letter" status={coverLetterStep ?? "pending"} />
                  ) : null}
                  {draft.toggles.email ? (
                    <StageChip label="Email" status={emailStep ?? "pending"} />
                  ) : null}
                </div>

              </div>
            </header>

            <div ref={threadRef} className="flex-1 overflow-y-auto">
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
                <ThreadCard
                  badge="Intake"
                  title="Job description and selected outputs"
                  description="This draft keeps the original job description and the outputs you selected when the draft was created."
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {selectedOutputs.map((output) => (
                        <Badge key={output} variant="secondary">
                          {output}
                        </Badge>
                      ))}
                    </div>
                    <div className="rounded-[24px] border border-white/10 bg-black/20 p-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div className="text-xs uppercase tracking-[0.24em] text-white/42">
                          Job description
                        </div>
                        {hasAssistantReply ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowFullJobDescription((current) => !current)}
                          >
                            {showFullJobDescription ? "Collapse" : "Expand"}
                          </Button>
                        ) : null}
                      </div>
                      <div
                        className={cn(
                          "whitespace-pre-wrap text-sm leading-6 text-white/72",
                          hasAssistantReply && !showFullJobDescription && "line-clamp-6",
                        )}
                      >
                        {draft.jobDescription}
                      </div>
                    </div>
                  </div>
                </ThreadCard>

                {draft.messages.length === 0 ? (
                  <ThreadCard
                    badge="Start"
                    title="Begin with the CV discussion"
                    description="The assistant will first decide whether your CV should stay as-is or be changed for this role."
                    className="bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(255,255,255,0.035))]"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3 text-sm text-white/70">
                        <Bot className="mt-0.5 size-5 text-amber-300" />
                        <div>
                          Ask the assistant to analyze the job description against your profile and suggest whether the CV needs changes.
                        </div>
                      </div>
                      <Button
                        onClick={() =>
                          void sendMessage(
                            "Analyze this job description against my profile and tell me whether my CV should stay as-is or what should change first.",
                          )
                        }
                        disabled={isChatLoading}
                      >
                        {isChatLoading ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <Sparkles />
                        )}
                        Analyze JD
                      </Button>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.messages.map((message) => (
                  <ThreadBubble
                    key={message.id}
                    message={message}
                    isLoading={
                      message.role === "assistant" && !message.content.trim() && loadingAction === "chat"
                    }
                  />
                ))}

                {draft.workflowStage === "cv_discussion" &&
                draft.pendingTransition?.type === "complete_cv_discussion" ? (
                  <ThreadCard
                    badge="CV ready"
                    title="The CV strategy is agreed"
                    description={draft.pendingTransition.reason}
                  >
                    {!cvSectionsReady ? (
                      <div className="mb-4 rounded-[22px] border border-amber-400/20 bg-amber-400/8 px-4 py-3 text-sm text-amber-100">
                        Refresh and resolve canonical CV sections in Profile before running the CV agents.
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={() => void runCvSectionGeneration()}
                        disabled={loadingAction === "cv-sections" || !cvSectionsReady}
                      >
                        {loadingAction === "cv-sections" ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <FileText />
                        )}
                        Generate section drafts
                      </Button>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "cv_preview_review" && draft.artifacts.cvSectionRun ? (
                  <ThreadCard
                    badge="CV sections"
                    title="Review the tailored CV sections"
                    description="Approve or edit each section, request targeted rework, then assemble the final CV PDF."
                  >
                    <CvSectionReview
                      run={draft.artifacts.cvSectionRun}
                      loadingAction={loadingAction}
                      onDraftChange={updateCvSectionDraft}
                      onApprove={approveCvSection}
                      onRequestRework={(key) => runCvSectionGeneration([key], `cv-rework-${key}`)}
                      onRegenerateAll={() => runCvSectionGeneration()}
                      onAssemble={assembleCvPdf}
                    />
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "cv_pdf_review" ? (
                  <ThreadCard
                    badge="CV PDF"
                    title="Review the generated CV"
                    description="Open the PDF, download it from here, or send the workflow back into CV discussion."
                  >
                    <div className="space-y-4">
                      {cvPreview.compileError ? (
                        <div className="rounded-[22px] border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                          PDF compilation failed. The LaTeX was kept, but the compiler returned an error:
                          <div className="mt-2 whitespace-pre-wrap text-rose-100/85">
                            {cvPreview.compileError}
                          </div>
                        </div>
                      ) : null}
                      {draft.pendingTransition?.type === "complete_cv_pdf_review" ? (
                        <div className="rounded-[22px] border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                          The assistant thinks the CV stage is ready to finish.
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-3">
                        {draft.artifacts.cvPdfBase64 ? (
                          <>
                            <Button variant="secondary" onClick={() => setPreviewKind("cv")}>
                              <Eye />
                              Open preview
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() =>
                                downloadPdf(
                                  draft.artifacts.cvPdfBase64,
                                  `${draft.companyName}-cv.pdf`,
                                )
                              }
                            >
                              <Download />
                              Download
                            </Button>
                            {draft.artifacts.cvLatex ? (
                              <Button
                                variant="secondary"
                                onClick={() =>
                                  downloadTextFile(
                                    draft.artifacts.cvLatex,
                                    `${draft.companyName}-cv.tex`,
                                  )
                                }
                              >
                                <Download />
                                Download LaTeX
                              </Button>
                            ) : null}
                          </>
                        ) : null}
                        <Button variant="ghost" onClick={() => void moveBackToDiscussion("cv")}>
                          Needs changes
                        </Button>
                        <Button onClick={() => void markCurrentStageDone()}>
                          <CheckCheck />
                          Done
                        </Button>
                      </div>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "cover_letter_discussion" &&
                draft.pendingTransition?.type === "complete_cover_letter_discussion" ? (
                  <ThreadCard
                    badge="Cover letter ready"
                    title="The cover letter strategy is agreed"
                    description={draft.pendingTransition.reason}
                  >
                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={() =>
                          void runTextGenerator(
                            "cover-preview",
                            "/api/ai/generate-cover-letter-preview",
                            "coverLetterPreviewText",
                          )
                        }
                        disabled={loadingAction === "cover-preview"}
                      >
                        {loadingAction === "cover-preview" ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <FileText />
                        )}
                        Make now
                      </Button>
                    </div>
                  </ThreadCard>
                ) : null}
                
                {draft.workflowStage === "cover_letter_preview_review" &&
                draft.artifacts.coverLetterPreviewText ? (
                  <ThreadCard
                    badge="Cover letter preview"
                    title="Review the tailored cover letter text"
                    description="Edit directly here or keep chatting before you generate the PDF."
                  >
                    <div className="space-y-4">
                      {draft.pendingTransition?.type === "complete_cover_letter_preview_review" ? (
                        <div className="rounded-[22px] border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                          The assistant thinks this cover letter preview is ready for PDF.
                        </div>
                      ) : null}
                      <Textarea
                        className="min-h-[18rem] border-white/10 bg-black/20 text-white"
                        value={previewEditors.coverLetter}
                        onChange={(event) =>
                          setPreviewEditors((current) => ({
                            ...current,
                            coverLetter: event.target.value,
                          }))
                        }
                      />
                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="secondary"
                          onClick={() =>
                            void savePreviewDraft("coverLetter", previewEditors.coverLetter)
                          }
                        >
                          Save edits
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setPreviewEditors((current) => ({
                              ...current,
                              coverLetter: draft.artifacts.coverLetterPreviewText,
                            }))
                          }
                        >
                          Reset to generated
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            void runTextGenerator(
                              "cover-preview",
                              "/api/ai/generate-cover-letter-preview",
                              "coverLetterPreviewText",
                            )
                          }
                          disabled={loadingAction === "cover-preview"}
                        >
                          {loadingAction === "cover-preview" ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <RefreshCcw />
                          )}
                          Regenerate
                        </Button>
                        <Button
                          onClick={() =>
                            void runLatexGenerator(
                              "cover-latex",
                              "/api/ai/generate-cover-letter-latex",
                              "coverLetter",
                            )
                          }
                          disabled={loadingAction === "cover-latex"}
                        >
                          {loadingAction === "cover-latex" ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <Sparkles />
                          )}
                          Generate PDF
                        </Button>
                      </div>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "cover_letter_pdf_review" ? (
                  <ThreadCard
                    badge="Cover letter PDF"
                    title="Review the generated cover letter"
                    description="Open the PDF, download it here, or send the workflow back for revisions."
                  >
                    <div className="space-y-4">
                      {coverLetterPreview.compileError ? (
                        <div className="rounded-[22px] border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                          PDF compilation failed. The LaTeX was kept, but the compiler returned an error:
                          <div className="mt-2 whitespace-pre-wrap text-rose-100/85">
                            {coverLetterPreview.compileError}
                          </div>
                        </div>
                      ) : null}
                      {draft.pendingTransition?.type === "complete_cover_letter_pdf_review" ? (
                        <div className="rounded-[22px] border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                          The assistant thinks the cover letter stage is ready to finish.
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-3">
                        {draft.artifacts.coverLetterPdfBase64 ? (
                          <>
                            <Button
                              variant="secondary"
                              onClick={() => setPreviewKind("coverLetter")}
                            >
                              <Eye />
                              Open preview
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() =>
                                downloadPdf(
                                  draft.artifacts.coverLetterPdfBase64,
                                  `${draft.companyName}-cover-letter.pdf`,
                                )
                              }
                            >
                              <Download />
                              Download
                            </Button>
                          </>
                        ) : null}
                        <Button
                          variant="ghost"
                          onClick={() => void moveBackToDiscussion("coverLetter")}
                        >
                          Needs changes
                        </Button>
                        <Button onClick={() => void markCurrentStageDone()}>
                          <CheckCheck />
                          Done
                        </Button>
                      </div>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "email_discussion" &&
                !draft.artifacts.emailText &&
                draft.pendingTransition?.type === "complete_email_stage" ? (
                  <ThreadCard
                    badge="Email ready"
                    title="The email direction is agreed"
                    description={draft.pendingTransition.reason}
                  >
                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={() =>
                          void runTextGenerator("email", "/api/ai/generate-email", "emailText")
                        }
                        disabled={loadingAction === "email"}
                      >
                        {loadingAction === "email" ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <Mail />
                        )}
                        Make email
                      </Button>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "email_discussion" && draft.artifacts.emailText ? (
                  <ThreadCard
                    badge="Email"
                    title="Review the application email"
                    description="This stays plain text. Copy it, ask for changes in chat, or regenerate it from the current brief."
                  >
                    <div className="space-y-4">
                      <div className="rounded-[24px] border border-white/10 bg-black/20 p-4 whitespace-pre-wrap text-sm leading-6 text-white/82">
                        {draft.artifacts.emailText}
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <Button variant="secondary" onClick={() => void copyEmail()}>
                          <Copy />
                          Copy
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            void runTextGenerator("email", "/api/ai/generate-email", "emailText")
                          }
                          disabled={loadingAction === "email"}
                        >
                          {loadingAction === "email" ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <RefreshCcw />
                          )}
                          Regenerate
                        </Button>
                        <Button onClick={() => void markCurrentStageDone()}>
                          <CheckCheck />
                          Done
                        </Button>
                      </div>
                    </div>
                  </ThreadCard>
                ) : null}

                {draft.workflowStage === "complete" ? (
                  <ThreadCard
                    badge="Complete"
                    title="All selected outputs are ready"
                    description="You can keep chatting for revisions, reopen the previews, or download the finished PDFs from this thread."
                    className="bg-[linear-gradient(180deg,rgba(16,185,129,0.12),rgba(255,255,255,0.035))]"
                  >
                    <div className="flex flex-wrap gap-3">
                      {draft.artifacts.cvPdfBase64 ? (
                        <>
                          <Button variant="secondary" onClick={() => setPreviewKind("cv")}>
                            <Eye />
                            Open CV
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() =>
                              downloadPdf(
                                draft.artifacts.cvPdfBase64,
                                `${draft.companyName}-cv.pdf`,
                              )
                            }
                          >
                            <Download />
                            Download CV
                          </Button>
                          {draft.artifacts.cvLatex ? (
                            <Button
                              variant="secondary"
                              onClick={() =>
                                downloadTextFile(
                                  draft.artifacts.cvLatex,
                                  `${draft.companyName}-cv.tex`,
                                )
                              }
                            >
                              <Download />
                              Download CV LaTeX
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                      {draft.artifacts.coverLetterPdfBase64 ? (
                        <>
                          <Button
                            variant="secondary"
                            onClick={() => setPreviewKind("coverLetter")}
                          >
                            <Eye />
                            Open cover letter
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() =>
                              downloadPdf(
                                draft.artifacts.coverLetterPdfBase64,
                                `${draft.companyName}-cover-letter.pdf`,
                              )
                            }
                          >
                            <Download />
                            Download cover letter
                          </Button>
                        </>
                      ) : null}
                      {draft.artifacts.emailText ? (
                        <Button variant="secondary" onClick={() => void copyEmail()}>
                          <Copy />
                          Copy email
                        </Button>
                      ) : null}
                    </div>
                  </ThreadCard>
                ) : null}
              </div>
            </div>

            <div className="border-t border-white/8 bg-[#090c12]/96 px-4 py-4 backdrop-blur sm:px-6">
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
                <div className="rounded-[30px] border border-white/10 bg-white/[0.04] p-3">
                  <div className="mb-3 grid gap-3 rounded-[24px] border border-white/10 bg-black/20 p-3 md:grid-cols-[11rem_minmax(0,1fr)]">
                    <div className="space-y-2">
                      <div className="text-[11px] uppercase tracking-[0.24em] text-white/42">
                        Model provider
                      </div>
                      <select
                        className="flex h-11 w-full rounded-full border border-white/10 bg-white/5 px-4 text-sm text-white outline-none"
                        value={modelConfig?.provider ?? settings.provider}
                        onChange={(event) =>
                          void persist({
                            ...draft,
                            providerOverride: event.target.value as typeof settings.provider,
                            modelOverride:
                              event.target.value === "groq"
                                ? "moonshotai/kimi-k2-instruct-0905"
                                : "gemini-3-flash",
                          })
                        }
                      >
                        <option value="groq">Groq</option>
                        <option value="google">Google</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-[11px] uppercase tracking-[0.24em] text-white/42">
                          Model
                        </div>
                        <div className="text-xs text-white/45">
                          {loadingModels ? "Refreshing models..." : "Switch while you chat"}
                        </div>
                      </div>
                      <select
                        className="flex h-11 w-full rounded-full border border-white/10 bg-white/5 px-4 text-sm text-white outline-none"
                        value={modelConfig?.model ?? settings.defaultModel}
                        onChange={(event) =>
                          void persist({
                            ...draft,
                            modelOverride: event.target.value,
                          })
                        }
                      >
                        {(availableModels.length > 0
                          ? availableModels
                          : [modelConfig?.model ?? settings.defaultModel]
                        ).map((modelId) => (
                          <option key={modelId} value={modelId}>
                            {modelId}
                          </option>
                        ))}
                      </select>
                      {!activeApiKey ? (
                        <div className="text-xs text-amber-200/80">
                          Add the API key for this provider in Profile to use it here.
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <Textarea
                    className="min-h-[8rem] border-none bg-transparent px-2 py-2 text-white shadow-none focus-visible:ring-0"
                    placeholder="Keep the conversation going. Ask for stronger positioning, fewer changes, or tell the assistant when you are ready."
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                  />
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="text-xs text-white/45">
                      Natural chat stays open through every stage. Buttons only control generation.
                    </div>
                    <Button
                      onClick={() => void sendMessage(chatInput)}
                      disabled={!chatInput.trim() || isChatLoading}
                    >
                      {isChatLoading ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <SendHorizontal />
                      )}
                      Send
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {previewKind && activePdfUrl ? (
        <DocumentPreview
          open={Boolean(previewKind)}
          onOpenChange={(open) => {
            if (!open) setPreviewKind(null);
          }}
          title={previewKind === "cv" ? "CV preview" : "Cover letter preview"}
          pdfUrl={activePdfUrl}
          onDownload={() =>
            downloadPdf(
              previewKind === "cv"
                ? draft.artifacts.cvPdfBase64
                : draft.artifacts.coverLetterPdfBase64,
              `${draft.companyName}-${previewKind}.pdf`,
            )
          }
        />
      ) : null}
    </>
  );
}
