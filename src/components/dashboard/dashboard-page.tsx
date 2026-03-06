"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BriefcaseBusiness, LoaderCircle, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { SiteShell } from "@/components/layout/site-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createEmptyApplicationDraft } from "@/lib/defaults";
import { useApplicationsStore, useProfileStore, useSettingsStore } from "@/lib/storage";
import { formatDate } from "@/lib/utils";
import { getActiveApiKey, getInitialWorkflowStage } from "@/lib/workflow";

export function DashboardPage() {
  const router = useRouter();
  const { applications, save, remove, isReady: appsReady } = useApplicationsStore();
  const { profile, isReady: profileReady } = useProfileStore();
  const { settings, isReady: settingsReady } = useSettingsStore();
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [toggles, setToggles] = useState({
    cv: true,
    coverLetter: true,
    email: true,
  });
  const [isCreating, setIsCreating] = useState(false);

  const ready = appsReady && profileReady && settingsReady;

  const profileHealth = useMemo(() => {
    return [
      getActiveApiKey(settings),
      profile.baseCvLatex,
      profile.personalInfo.fullName,
      profile.cvPlainText,
    ].filter(Boolean).length;
  }, [profile, settings]);

  async function handleCreate() {
    if (!companyName.trim() || !roleTitle.trim() || !jobDescription.trim()) {
      toast.error("Company, role, and job description are required.");
      return;
    }

    try {
      setIsCreating(true);
      const draft = createEmptyApplicationDraft(companyName.trim(), roleTitle.trim());
      draft.jobDescription = jobDescription.trim();
      draft.toggles = toggles;
      draft.workflowStage = getInitialWorkflowStage(toggles);
      draft.pendingTransition = null;
      await save(draft);
      router.push(`/applications/${draft.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create application.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <SiteShell
      title="Application workspace"
      description="Start a draft, discuss changes with AI, lock the brief, and generate only the documents each company actually asks for."
      actions={<Badge>{profileHealth}/4 profile essentials ready</Badge>}
    >
      {!ready ? (
        <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
          <CardContent className="flex min-h-56 items-center justify-center">
            <LoaderCircle className="size-8 animate-spin text-amber-400" />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-6">
            <Card className="border-black/5 bg-stone-950 text-stone-50 dark:border-white/8">
              <CardHeader>
                <CardTitle className="font-display text-3xl">One profile, many tailored outputs</CardTitle>
                <CardDescription className="text-stone-300/72">
                  Your base CV stays unchanged. Each application stores its own variant CV, cover letter, and email draft.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3">
                <Link href="/profile">
                  <Button>Open profile</Button>
                </Link>
                <Badge variant="secondary">Default model: {settings.defaultModel}</Badge>
              </CardContent>
            </Card>

            <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
              <CardHeader>
                <CardTitle>Recent drafts</CardTitle>
                <CardDescription>
                  Jump back into an application chat or regenerate artifacts.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {applications.length === 0 ? (
                  <div className="rounded-[28px] border border-dashed border-black/10 px-6 py-12 text-center text-sm text-[var(--muted)] dark:border-white/10">
                    No drafts yet. Start one from the panel on the right.
                  </div>
                ) : (
                  applications.map((application) => (
                    <div
                      key={application.id}
                      className="flex flex-col gap-3 rounded-[28px] border border-black/5 bg-white/70 p-5 dark:border-white/8 dark:bg-white/6 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
                          <BriefcaseBusiness className="size-4" />
                          {formatDate(application.updatedAt)}
                        </div>
                        <div className="text-lg font-semibold">
                          {application.companyName} · {application.roleTitle}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {application.toggles.cv ? <Badge>CV</Badge> : null}
                          {application.toggles.coverLetter ? <Badge variant="secondary">CL</Badge> : null}
                          {application.toggles.email ? <Badge variant="secondary">Email</Badge> : null}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <Link href={`/applications/${application.id}`}>
                          <Button variant="secondary">Open</Button>
                        </Link>
                        <Button variant="ghost" onClick={() => void remove(application.id)}>
                          <Trash2 />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
            <CardHeader>
              <CardTitle>Start a new application</CardTitle>
              <CardDescription>
                Paste the full job description and decide which artifacts should be part of this draft.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="text-sm font-medium">Company</div>
                  <Input value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-medium">Role</div>
                  <Input value={roleTitle} onChange={(event) => setRoleTitle(event.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium">Job description</div>
                <Textarea
                  className="min-h-[20rem]"
                  value={jobDescription}
                  onChange={(event) => setJobDescription(event.target.value)}
                />
              </div>
              <div className="grid gap-3 rounded-[28px] border border-black/5 bg-black/[0.02] p-4 dark:border-white/8 dark:bg-white/[0.04]">
                {(
                  [
                    ["cv", "Tailored CV"],
                    ["coverLetter", "Cover letter"],
                    ["email", "Application email"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{label}</div>
                      <div className="text-sm text-[var(--muted)]">
                        {key === "cv"
                          ? "Recommended for most applications."
                          : key === "coverLetter"
                            ? "Useful when the listing asks for one."
                            : "Create a plain-text outreach email."}
                      </div>
                    </div>
                    <Switch
                      checked={toggles[key]}
                      onCheckedChange={(checked) =>
                        setToggles((current) => ({
                          ...current,
                          [key]: checked,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
              <Button onClick={() => void handleCreate()} disabled={isCreating}>
                {isCreating ? <LoaderCircle className="animate-spin" /> : <Plus />}
                Create draft
              </Button>
              <div className="rounded-[24px] border border-black/5 bg-white/70 px-4 py-4 text-sm text-[var(--muted)] dark:border-white/8 dark:bg-white/6">
                <div className="flex items-center gap-2 font-medium text-[var(--foreground)]">
                  <Sparkles className="size-4 text-amber-400" />
                  Workflow
                </div>
                <div className="mt-2">1. Analyze the JD in chat.</div>
                <div>2. Approve the brief.</div>
                <div>3. Generate plain-text previews first.</div>
                <div>4. Generate final LaTeX and PDF only after you like the preview.</div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </SiteShell>
  );
}
