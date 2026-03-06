"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { BriefPanel } from "@/components/application/brief-panel";
import { ChatPanel } from "@/components/application/chat-panel";
import { DocumentPreview } from "@/components/application/document-preview";
import { DocumentsPanel } from "@/components/application/documents-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApplicationsStore, useProfileStore, useSettingsStore } from "@/lib/storage";
import {
  base64ToPdfUrl,
  compileLatex,
  generateLatexArtifact,
  generateTextArtifact,
  repairLatex,
  streamApplicationChat,
} from "@/lib/client-api";
import type { ApplicationDraft, ChatMessage } from "@/lib/types";
import { formatDate, makeId } from "@/lib/utils";

function downloadPdf(base64: string, filename: string) {
  const link = document.createElement("a");
  link.href = `data:application/pdf;base64,${base64}`;
  link.download = filename;
  link.click();
}

async function streamIntoText(
  body: ReadableStream<Uint8Array>,
  onChunk: (chunk: string) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    onChunk(decoder.decode(value, { stream: true }));
  }
}

export function ApplicationWorkspace({ applicationId }: { applicationId: string }) {
  const { applications, save, isReady: appsReady } = useApplicationsStore();
  const { profile, isReady: profileReady } = useProfileStore();
  const { settings, isReady: settingsReady } = useSettingsStore();
  const [draft, setDraft] = useState<ApplicationDraft | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [activeTab, setActiveTab] = useState("chat");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<"cv" | "coverLetter" | null>(null);
  const [pdfUrls, setPdfUrls] = useState({ cv: "", coverLetter: "" });

  const ready = appsReady && profileReady && settingsReady;

  useEffect(() => {
    if (!appsReady) {
      return;
    }
    setDraft(applications.find((application) => application.id === applicationId) ?? null);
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

  const statusBadges = useMemo(
    () =>
      [
        draft?.toggles.cv ? "CV" : null,
        draft?.toggles.coverLetter ? "Cover letter" : null,
        draft?.toggles.email ? "Email" : null,
      ].filter(Boolean) as string[],
    [draft?.toggles.coverLetter, draft?.toggles.cv, draft?.toggles.email],
  );

  async function persist(next: ApplicationDraft) {
    setDraft(next);
    await save(next);
  }

  async function sendMessage(content: string) {
    if (!draft || !content.trim()) return;

    try {
      setLoadingAction("chat");
      const userMessage: ChatMessage = {
        id: makeId("msg"),
        role: "user",
        content,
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
        messages: [...draft.messages, userMessage, assistantMessage],
      };
      await persist(optimistic);
      setChatInput("");

      const stream = await streamApplicationChat({
        apiKey: settings.geminiApiKey,
        model: settings.defaultModel,
        profile,
        draft: optimistic,
        templates: settings.promptTemplates,
        messages: optimistic.messages,
      });
      if (!stream) throw new Error("Missing streamed response body.");

      let buffer = "";
      await streamIntoText(stream, (chunk) => {
        buffer += chunk;
        setDraft({
          ...optimistic,
          messages: optimistic.messages.map((message) =>
            message.id === assistantMessage.id ? { ...message, content: buffer } : message,
          ),
        });
      });

      await save({
        ...optimistic,
        messages: optimistic.messages.map((message) =>
          message.id === assistantMessage.id ? { ...message, content: buffer } : message,
        ),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Chat failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function runTextGenerator(
    actionKey: string,
    route: string,
    artifactKey: keyof ApplicationDraft["artifacts"],
  ) {
    if (!draft || !settings.geminiApiKey) {
      toast.error("Add a Gemini key in Profile first.");
      return;
    }

    try {
      setLoadingAction(actionKey);
      const result = await generateTextArtifact(route, {
        apiKey: settings.geminiApiKey,
        model: settings.defaultModel,
        profile,
        draft,
        templates: settings.promptTemplates,
      });
      await persist({
        ...draft,
        artifacts: {
          ...draft.artifacts,
          [artifactKey]: result.text,
        },
      });
      toast.success("Generated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function compileWithRepair(kind: "cv" | "coverLetter", latex: string) {
    try {
      const compiled = await compileLatex(latex);
      return { latex, base64: compiled.base64, error: "" };
    } catch (error) {
      const rawError = error instanceof Error ? error.message : "Compilation failed.";
      try {
        const repaired = await repairLatex({
          apiKey: settings.geminiApiKey,
          model: settings.defaultModel,
          latex,
          error: rawError,
          templates: settings.promptTemplates,
        });
        const compiled = await compileLatex(repaired.latex);
        return { latex: repaired.latex, base64: compiled.base64, error: "" };
      } catch {
        return { latex, base64: "", error: rawError };
      }
    }
  }

  async function runLatexGenerator(actionKey: string, route: string, kind: "cv" | "coverLetter") {
    if (!draft || !settings.geminiApiKey) {
      toast.error("Add a Gemini key in Profile first.");
      return;
    }

    try {
      setLoadingAction(actionKey);
      const result = await generateLatexArtifact(route, {
        apiKey: settings.geminiApiKey,
        model: settings.defaultModel,
        profile,
        draft,
        templates: settings.promptTemplates,
      });
      const compiled = await compileWithRepair(kind, result.latex);
      await persist({
        ...draft,
        artifacts:
          kind === "cv"
            ? {
                ...draft.artifacts,
                cvLatex: compiled.latex,
                cvPdfBase64: compiled.base64,
                cvCompileError: compiled.error,
              }
            : {
                ...draft.artifacts,
                coverLetterLatex: compiled.latex,
                coverLetterPdfBase64: compiled.base64,
                coverLetterCompileError: compiled.error,
              },
      });
      if (!compiled.base64) toast.error("LaTeX generated, but PDF compilation failed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed.");
    } finally {
      setLoadingAction(null);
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

  return (
    <>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.18),transparent_22%),linear-gradient(180deg,#080a0f,#11141d)] px-4 py-4 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[96rem] flex-col rounded-[36px] border border-white/8 bg-white/[0.04] backdrop-blur-2xl">
          <header className="flex flex-col gap-5 border-b border-white/8 px-5 py-5 sm:px-8 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <Link href="/" className="inline-flex items-center gap-2 text-sm text-white/60 transition hover:text-white">
                <ArrowLeft className="size-4" />
                Dashboard
              </Link>
              <div className="space-y-1">
                <div className="text-[11px] uppercase tracking-[0.28em] text-white/45">Application draft</div>
                <h1 className="font-display text-3xl tracking-tight">
                  {draft.companyName} · {draft.roleTitle}
                </h1>
                <p className="text-sm text-white/58">
                  Updated {formatDate(draft.updatedAt)} · Base CV remains untouched, this draft stores only the tailored variant.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {statusBadges.map((badge) => (
                <Badge key={badge}>{badge}</Badge>
              ))}
            </div>
          </header>

          <div className="border-b border-white/8 px-5 py-4 sm:px-8">
            <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/[0.03] p-4 md:grid-cols-3">
              {(
                [
                  ["cv", "CV"],
                  ["coverLetter", "Cover letter"],
                  ["email", "Email"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-4 rounded-[22px] border border-white/8 bg-black/15 px-4 py-3">
                  <div>
                    <div className="font-medium">{label}</div>
                    <div className="text-sm text-white/55">
                      {key === "cv"
                        ? "Generate a tailored CV variant."
                        : key === "coverLetter"
                          ? "Preview first, then export as PDF."
                          : "Plain text only, ready to copy."}
                    </div>
                  </div>
                  <Switch
                    checked={draft.toggles[key]}
                    onCheckedChange={(checked) =>
                      void persist({
                        ...draft,
                        toggles: {
                          ...draft.toggles,
                          [key]: checked,
                        },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 px-5 py-5 sm:px-8">
            <div className="hidden h-full gap-6 xl:grid xl:grid-cols-[minmax(0,1.15fr)_minmax(25rem,0.85fr)]">
              <ChatPanel
                draft={draft}
                loadingAction={loadingAction}
                chatInput={chatInput}
                setChatInput={setChatInput}
                onSend={sendMessage}
              />
              <div className="grid h-full gap-6 xl:grid-rows-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
                <BriefPanel draft={draft} onDraftChange={persist} />
                <DocumentsPanel
                  draft={draft}
                  loadingAction={loadingAction}
                  onDraftChange={persist}
                  onGenerateCvPreview={() =>
                    runTextGenerator("cv-preview", "/api/ai/generate-cv-preview", "cvPreviewText")
                  }
                  onGenerateCvLatex={() => runLatexGenerator("cv-latex", "/api/ai/generate-cv-latex", "cv")}
                  onGenerateCoverPreview={() =>
                    runTextGenerator(
                      "cover-preview",
                      "/api/ai/generate-cover-letter-preview",
                      "coverLetterPreviewText",
                    )
                  }
                  onGenerateCoverLatex={() =>
                    runLatexGenerator(
                      "cover-latex",
                      "/api/ai/generate-cover-letter-latex",
                      "coverLetter",
                    )
                  }
                  onGenerateEmail={() =>
                    runTextGenerator("email", "/api/ai/generate-email", "emailText")
                  }
                  onPreviewOpen={setPreviewKind}
                />
              </div>
            </div>

            <div className="xl:hidden">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="mb-4 w-full justify-between">
                  <TabsTrigger value="chat">Chat</TabsTrigger>
                  <TabsTrigger value="brief">Brief</TabsTrigger>
                  <TabsTrigger value="docs">Docs</TabsTrigger>
                </TabsList>
                <TabsContent value="chat" className="mt-0">
                  <ChatPanel
                    draft={draft}
                    loadingAction={loadingAction}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                    onSend={sendMessage}
                  />
                </TabsContent>
                <TabsContent value="brief" className="mt-0">
                  <BriefPanel draft={draft} onDraftChange={persist} />
                </TabsContent>
                <TabsContent value="docs" className="mt-0">
                  <DocumentsPanel
                    draft={draft}
                    loadingAction={loadingAction}
                    onDraftChange={persist}
                    onGenerateCvPreview={() =>
                      runTextGenerator("cv-preview", "/api/ai/generate-cv-preview", "cvPreviewText")
                    }
                    onGenerateCvLatex={() => runLatexGenerator("cv-latex", "/api/ai/generate-cv-latex", "cv")}
                    onGenerateCoverPreview={() =>
                      runTextGenerator(
                        "cover-preview",
                        "/api/ai/generate-cover-letter-preview",
                        "coverLetterPreviewText",
                      )
                    }
                    onGenerateCoverLatex={() =>
                      runLatexGenerator(
                        "cover-latex",
                        "/api/ai/generate-cover-letter-latex",
                        "coverLetter",
                      )
                    }
                    onGenerateEmail={() =>
                      runTextGenerator("email", "/api/ai/generate-email", "emailText")
                    }
                    onPreviewOpen={setPreviewKind}
                  />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>

      {previewKind && (previewKind === "cv" ? pdfUrls.cv : pdfUrls.coverLetter) ? (
        <DocumentPreview
          open={Boolean(previewKind)}
          onOpenChange={(open) => {
            if (!open) setPreviewKind(null);
          }}
          title={previewKind === "cv" ? "CV preview" : "Cover letter preview"}
          pdfUrl={previewKind === "cv" ? pdfUrls.cv : pdfUrls.coverLetter}
          onDownload={() =>
            downloadPdf(
              previewKind === "cv" ? draft.artifacts.cvPdfBase64 : draft.artifacts.coverLetterPdfBase64,
              `${draft.companyName}-${previewKind}.pdf`,
            )
          }
        />
      ) : null}
    </>
  );
}
