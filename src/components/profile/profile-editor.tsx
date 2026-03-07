"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileUp,
  LoaderCircle,
  Save,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { SiteShell } from "@/components/layout/site-shell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { defaultProfile, defaultSettings } from "@/lib/defaults";
import { parseExtraFiles } from "@/lib/file-text";
import {
  fetchProviderModels,
  extractCvSections,
  parseProfileFromCv,
  validateProviderKey,
} from "@/lib/client-api";
import { CvSectionManager } from "@/components/profile/cv-section-manager";
import { exportAppData, importAppData, useProfileStore, useSettingsStore } from "@/lib/storage";
import type { AppExport, ExtraFile, Profile, Settings } from "@/lib/types";
import {
  createEmptyCvSectionExtractionState,
  normalizeCvSectionExtractionState,
  resolveUnmatchedBlock,
  upsertCanonicalSection,
} from "@/lib/cv-sections";
import { getActiveApiKey } from "@/lib/workflow";

function commaSplit(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ProfileEditor() {
  const router = useRouter();
  const { settings, save: saveSettings, isReady: settingsReady } = useSettingsStore();
  const { profile, save: saveProfile, isReady: profileReady } = useProfileStore();
  const [draftSettings, setDraftSettings] = useState<Settings>(defaultSettings);
  const [draftProfile, setDraftProfile] = useState<Profile>(defaultProfile);
  const [skillsInput, setSkillsInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [isParsingProfile, setIsParsingProfile] = useState(false);
  const [isExtractingSections, setIsExtractingSections] = useState(false);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);

  useEffect(() => {
    if (!settingsReady || !profileReady) {
      return;
    }

    setDraftSettings(settings);
    setDraftProfile(profile);
    setSkillsInput(profile.skills.join(", "));
    setAvailableModels(settings.defaultModel ? [settings.defaultModel] : []);
  }, [profile, profileReady, settings, settingsReady]);

  const isReady = settingsReady && profileReady;
  const activeApiKey = getActiveApiKey(draftSettings);

  const completionLabel = useMemo(() => {
    const complete = [
      activeApiKey,
      draftProfile.baseCvLatex,
      draftProfile.personalInfo.fullName,
      draftProfile.cvPlainText,
    ].filter(Boolean).length;

    return `${complete}/4 essentials ready`;
  }, [activeApiKey, draftProfile]);

  async function updateSettings(next: Settings) {
    setDraftSettings(next);
    try {
      await saveSettings(next);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save settings.");
    }
  }

  const loadModels = useCallback(async () => {
    if (!activeApiKey.trim()) {
      setAvailableModels([]);
      return;
    }

    try {
      setIsLoadingModels(true);
      const result = await fetchProviderModels({
        provider: draftSettings.provider,
        apiKey: activeApiKey,
      });
      setAvailableModels(result.models);
      setDraftSettings((current) => ({
        ...current,
        defaultModel:
          result.models.includes(current.defaultModel) ? current.defaultModel : result.defaultModel,
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load models.");
    } finally {
      setIsLoadingModels(false);
    }
  }, [activeApiKey, draftSettings.provider]);

  useEffect(() => {
    if (!activeApiKey.trim()) {
      setAvailableModels(draftSettings.defaultModel ? [draftSettings.defaultModel] : []);
      return;
    }

    void loadModels();
  }, [activeApiKey, draftSettings.defaultModel, draftSettings.provider, loadModels]);

  async function handleSave() {
    try {
      setIsSaving(true);
      await Promise.all([
        saveSettings(draftSettings),
        saveProfile({
          ...draftProfile,
          skills: commaSplit(skillsInput),
        }),
      ]);
      toast.success("Profile saved locally.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save profile.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleValidateKey() {
    try {
      setIsTestingKey(true);
      const result = await validateProviderKey({
        provider: draftSettings.provider,
        apiKey: activeApiKey,
        model: draftSettings.defaultModel,
      });

      if (!result.ok) {
        throw new Error("Provider key validation failed.");
      }

      toast.success(
        draftSettings.provider === "groq" ? "Groq key is working." : "Google key is working.",
      );
      await loadModels();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Key validation failed.");
    } finally {
      setIsTestingKey(false);
    }
  }

  async function handleCvUpload(file: File) {
    const text = await file.text();
    setDraftProfile((current) => ({
      ...current,
      baseCvLatex: text,
      cvSectionExtraction: createEmptyCvSectionExtractionState(),
    }));
    toast.success("Base CV loaded.");
  }

  async function handleParseProfile() {
    try {
      setIsParsingProfile(true);
      const parsed = await parseProfileFromCv({
        provider: draftSettings.provider,
        apiKey: activeApiKey,
        model: draftSettings.defaultModel,
        cvLatex: draftProfile.baseCvLatex,
      });

      setDraftProfile((current) => ({
        ...current,
        personalInfo: parsed.personalInfo,
        summary: parsed.summary,
        skills: parsed.skills,
        experience: parsed.experience,
        education: parsed.education,
        projects: parsed.projects,
        cvPlainText: parsed.cvPlainText,
      }));
      setSkillsInput(parsed.skills.join(", "));
      toast.success("Profile auto-filled from CV.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Profile parsing failed.");
    } finally {
      setIsParsingProfile(false);
    }
  }

  async function handleExtractSections() {
    try {
      setIsExtractingSections(true);
      const extraction = await extractCvSections({
        latex: draftProfile.baseCvLatex,
      });

      setDraftProfile((current) => ({
        ...current,
        cvSectionExtraction: normalizeCvSectionExtractionState(extraction),
      }));
      toast.success("CV sections extracted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "CV section extraction failed.");
    } finally {
      setIsExtractingSections(false);
    }
  }

  function updateSectionLatex(key: keyof Profile["cvSectionExtraction"]["sections"], value: string) {
    setDraftProfile((current) => ({
      ...current,
      cvSectionExtraction: upsertCanonicalSection(current.cvSectionExtraction, key, value),
    }));
  }

  function updateUnmatchedTarget(blockId: string, targetKey: keyof Profile["cvSectionExtraction"]["sections"] | null) {
    setDraftProfile((current) => ({
      ...current,
      cvSectionExtraction: {
        ...current.cvSectionExtraction,
        unmatchedBlocks: current.cvSectionExtraction.unmatchedBlocks.map((block) =>
          block.id === blockId ? { ...block, targetKey } : block,
        ),
      },
    }));
  }

  function resolveUnmatched(
    blockId: string,
    resolution: "keep_static" | "moved_to_section",
    targetKey?: keyof Profile["cvSectionExtraction"]["sections"] | null,
  ) {
    setDraftProfile((current) => ({
      ...current,
      cvSectionExtraction: resolveUnmatchedBlock(
        current.cvSectionExtraction,
        blockId,
        resolution,
        targetKey ?? null,
      ),
    }));
  }

  async function handleExtraDocsUpload(files: FileList | null) {
    if (!files?.length) {
      return;
    }

    try {
      setIsUploadingFiles(true);
      const parsed = await parseExtraFiles(files);
      setDraftProfile((current) => ({
        ...current,
        extraFiles: [...current.extraFiles, ...parsed],
      }));
      toast.success(`${parsed.length} extra document(s) added.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to read uploaded files.");
    } finally {
      setIsUploadingFiles(false);
    }
  }

  function removeExtraFile(fileId: string) {
    setDraftProfile((current) => ({
      ...current,
      extraFiles: current.extraFiles.filter((file) => file.id !== fileId),
    }));
  }

  async function handleExport() {
    const exported = await exportAppData();
    const blob = new Blob([JSON.stringify(exported, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aicvcl-export-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(file: File) {
    try {
      const text = await file.text();
      const data = JSON.parse(text) as AppExport;
      await importAppData(data);
      toast.success("Local data imported.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed.");
    }
  }

  if (!isReady) {
    return (
      <SiteShell
        title="Profile"
        description="Load your base CV, extra documents, and AI settings before generating job-specific variants."
      >
        <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
          <CardContent className="flex min-h-64 items-center justify-center">
            <LoaderCircle className="size-8 animate-spin text-amber-400" />
          </CardContent>
        </Card>
      </SiteShell>
    );
  }

  return (
    <SiteShell
      eyebrow="Profile setup"
      title="Your application base"
      description="Store the canonical CV, parse it into structured fields, add extra context, and customize the prompts used by each AI step."
      actions={
        <>
          <Badge>{completionLabel}</Badge>
          <Button variant="secondary" onClick={() => void handleExport()}>
            <Download />
            Export
          </Button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-black/8 bg-white px-4 py-2 text-sm dark:border-white/8 dark:bg-white/5">
            <Upload className="size-4" />
            Import
            <input
              className="hidden"
              type="file"
              accept="application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void handleImport(file);
                }
              }}
            />
          </label>
          <Button onClick={() => void handleSave()} disabled={isSaving}>
            {isSaving ? <LoaderCircle className="animate-spin" /> : <Save />}
            Save profile
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1.12fr_0.88fr]">
        <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
          <CardHeader>
            <CardTitle>Profile sections</CardTitle>
            <CardDescription>
              Everything is local-first. Uploaded provider keys stay in browser storage unless you export them yourself.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" className="space-y-4">
              <AccordionItem value="api" className="rounded-[28px] border border-black/5 px-5 dark:border-white/8">
                <AccordionTrigger>Provider, key, and model</AccordionTrigger>
                <AccordionContent className="space-y-4 pb-5">
                  <div className="space-y-2">
                    <Label htmlFor="provider">Provider</Label>
                    <select
                      id="provider"
                      className="flex h-11 w-full rounded-full border border-black/10 bg-white px-4 text-sm outline-none dark:border-white/10 dark:bg-white/5"
                      value={draftSettings.provider}
                      onChange={(event) =>
                        void updateSettings({
                          ...draftSettings,
                          provider: event.target.value as Settings["provider"],
                          defaultModel:
                            event.target.value === "groq"
                              ? "moonshotai/kimi-k2-instruct-0905"
                              : "gemini-3-flash",
                        })
                      }
                    >
                      <option value="groq">Groq</option>
                      <option value="google">Google AI Studio</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="apiKey">
                      {draftSettings.provider === "groq" ? "Groq API key" : "Google AI Studio API key"}
                    </Label>
                    <Input
                      id="apiKey"
                      type="password"
                      value={activeApiKey}
                      onChange={(event) =>
                        void updateSettings({
                          ...draftSettings,
                          ...(draftSettings.provider === "groq"
                            ? { groqApiKey: event.target.value }
                            : { googleApiKey: event.target.value }),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="defaultModel">Default model</Label>
                    {availableModels.length > 0 ? (
                      <select
                        id="defaultModel"
                        className="flex h-11 w-full rounded-full border border-black/10 bg-white px-4 text-sm outline-none dark:border-white/10 dark:bg-white/5"
                        value={draftSettings.defaultModel}
                        onChange={(event) =>
                          void updateSettings({
                            ...draftSettings,
                            defaultModel: event.target.value,
                          })
                        }
                      >
                        {availableModels.map((modelId) => (
                          <option key={modelId} value={modelId}>
                            {modelId}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        id="defaultModel"
                        value={draftSettings.defaultModel}
                        onChange={(event) =>
                          void updateSettings({
                            ...draftSettings,
                            defaultModel: event.target.value,
                          })
                        }
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button variant="secondary" onClick={() => void handleValidateKey()} disabled={isTestingKey}>
                      {isTestingKey ? <LoaderCircle className="animate-spin" /> : <CheckCircle2 />}
                      Test key
                    </Button>
                    <Button variant="secondary" onClick={() => void loadModels()} disabled={isLoadingModels}>
                      {isLoadingModels ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                      Refresh models
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="cv" className="rounded-[28px] border border-black/5 px-5 dark:border-white/8">
                <AccordionTrigger>Base CV source</AccordionTrigger>
                <AccordionContent className="space-y-4 pb-5">
                  <label className="flex cursor-pointer items-center gap-3 rounded-[24px] border border-dashed border-black/10 bg-black/[0.02] px-4 py-4 text-sm dark:border-white/12 dark:bg-white/[0.04]">
                    <FileUp className="size-4" />
                    Upload LaTeX CV
                    <input
                      className="hidden"
                      type="file"
                      accept=".tex,text/plain"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) {
                          void handleCvUpload(file);
                        }
                      }}
                    />
                  </label>
                  <div className="space-y-2">
                    <Label htmlFor="cvSource">Base CV LaTeX</Label>
                    <Textarea
                      id="cvSource"
                      className="min-h-72"
                      value={draftProfile.baseCvLatex}
                      onChange={(event) =>
                        setDraftProfile((current) => ({
                          ...current,
                          baseCvLatex: event.target.value,
                          cvSectionExtraction: createEmptyCvSectionExtractionState(),
                        }))
                      }
                    />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => void handleParseProfile()}
                      disabled={!draftProfile.baseCvLatex || isParsingProfile}
                    >
                      {isParsingProfile ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                      Parse profile from CV
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void handleExtractSections()}
                      disabled={!draftProfile.baseCvLatex || isExtractingSections}
                    >
                      {isExtractingSections ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                      Extract CV sections
                    </Button>
                  </div>
                  <CvSectionManager
                    baseCvLatex={draftProfile.baseCvLatex}
                    extraction={draftProfile.cvSectionExtraction}
                    isExtracting={isExtractingSections}
                    onExtract={handleExtractSections}
                    onSectionChange={updateSectionLatex}
                    onUnmatchedTargetChange={updateUnmatchedTarget}
                    onResolveUnmatched={resolveUnmatched}
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="details" className="rounded-[28px] border border-black/5 px-5 dark:border-white/8">
                <AccordionTrigger>Personal details and summary</AccordionTrigger>
                <AccordionContent className="pb-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {(
                      [
                        ["fullName", "Full name"],
                        ["headline", "Headline"],
                        ["email", "Email"],
                        ["phone", "Phone"],
                        ["location", "Location"],
                        ["address", "Address"],
                        ["linkedin", "LinkedIn"],
                        ["github", "GitHub"],
                        ["website", "Website"],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field} className="space-y-2">
                        <Label htmlFor={field}>{label}</Label>
                        <Input
                          id={field}
                          value={draftProfile.personalInfo[field]}
                          onChange={(event) =>
                            setDraftProfile((current) => ({
                              ...current,
                              personalInfo: {
                                ...current.personalInfo,
                                [field]: event.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 space-y-2">
                    <Label htmlFor="summary">Summary</Label>
                    <Textarea
                      id="summary"
                      value={draftProfile.summary}
                      onChange={(event) =>
                        setDraftProfile((current) => ({
                          ...current,
                          summary: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="mt-4 space-y-2">
                    <Label htmlFor="skills">Skills</Label>
                    <Input id="skills" value={skillsInput} onChange={(event) => setSkillsInput(event.target.value)} />
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="extra" className="rounded-[28px] border border-black/5 px-5 dark:border-white/8">
                <AccordionTrigger>Extra docs and notes</AccordionTrigger>
                <AccordionContent className="space-y-4 pb-5">
                  <label className="flex cursor-pointer items-center gap-3 rounded-[24px] border border-dashed border-black/10 bg-black/[0.02] px-4 py-4 text-sm dark:border-white/12 dark:bg-white/[0.04]">
                    <Upload className="size-4" />
                    {isUploadingFiles ? "Reading files..." : "Upload PDF, DOCX, TXT, TEX, MD"}
                    <input
                      className="hidden"
                      type="file"
                      multiple
                      accept=".pdf,.docx,.txt,.tex,.md"
                      onChange={(event) => void handleExtraDocsUpload(event.target.files)}
                    />
                  </label>
                  {draftProfile.extraFiles.length > 0 ? (
                    <div className="space-y-3">
                      {draftProfile.extraFiles.map((file: ExtraFile) => (
                        <div
                          key={file.id}
                          className="rounded-[22px] border border-black/5 bg-white/70 px-4 py-3 dark:border-white/8 dark:bg-white/6"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <div className="text-sm font-medium">{file.name}</div>
                              <div className="text-xs text-[var(--muted)]">
                                {file.text ? `${file.text.length} chars extracted` : "No text extracted"}
                              </div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => removeExtraFile(file.id)}>
                              Remove
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="extraNotes">Free-text notes</Label>
                    <Textarea
                      id="extraNotes"
                      value={draftProfile.extraNotes}
                      onChange={(event) =>
                        setDraftProfile((current) => ({
                          ...current,
                          extraNotes: event.target.value,
                        }))
                      }
                    />
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="cover" className="rounded-[28px] border border-black/5 px-5 dark:border-white/8">
                <AccordionTrigger>Cover letter defaults</AccordionTrigger>
                <AccordionContent className="pb-5">
                  <Textarea
                    value={draftProfile.coverLetterPreferences}
                    onChange={(event) =>
                      setDraftProfile((current) => ({
                        ...current,
                        coverLetterPreferences: event.target.value,
                      }))
                    }
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="prompts" className="rounded-[28px] border border-black/5 px-5 dark:border-white/8">
                <AccordionTrigger>Prompt templates</AccordionTrigger>
                <AccordionContent className="space-y-4 pb-5">
                  {(Object.keys(draftSettings.promptTemplates) as Array<keyof Settings["promptTemplates"]>).map(
                    (key) => (
                      <div key={key} className="space-y-2">
                        <Label htmlFor={key}>{key}</Label>
                        <Textarea
                          id={key}
                          value={draftSettings.promptTemplates[key]}
                          onChange={(event) =>
                            setDraftSettings((current) => ({
                              ...current,
                              promptTemplates: {
                                ...current.promptTemplates,
                                [key]: event.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    ),
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-black/5 bg-stone-950 text-stone-50 dark:border-white/8">
            <CardHeader>
              <CardTitle>What this controls</CardTitle>
              <CardDescription className="text-stone-300/70">
                Every application draft uses this profile as the stable context layer.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-stone-300/75">
              <div>1. Base CV is preserved for future use.</div>
              <div>2. Generated CVs are saved as per-job variants.</div>
              <div>3. Extra docs and notes enrich the context the AI sees.</div>
              <div>4. Prompt templates stay editable so you can tune the workflow.</div>
            </CardContent>
          </Card>

          <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
            <CardHeader>
              <CardTitle>Parsed CV text</CardTitle>
              <CardDescription>
                Used for prompt context and manual cleanup when the parser misses something.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                className="min-h-[24rem]"
                value={draftProfile.cvPlainText}
                onChange={(event) =>
                  setDraftProfile((current) => ({
                    ...current,
                    cvPlainText: event.target.value,
                  }))
                }
              />
            </CardContent>
          </Card>

          <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
            <CardHeader>
              <CardTitle>Next step</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button onClick={() => router.push("/")}>Go to dashboard</Button>
              <Button variant="secondary" onClick={() => void handleSave()}>
                Save before leaving
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </SiteShell>
  );
}
