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
      draft.providerOverride = settings.provider;
      draft.modelOverride = settings.defaultModel;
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
      description="Start a new application first. Recent drafts stay in the sidebar so the main page stays focused on the next role."
      actions={<Badge>{profileHealth}/4 profile essentials ready</Badge>}
    >
      {!ready ? (
        <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
          <CardContent className="flex min-h-56 items-center justify-center">
            <LoaderCircle className="size-8 animate-spin text-amber-400" />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
          <aside className="space-y-6">
            <Card className="border-black/5 bg-stone-950 text-stone-50 dark:border-white/8">
              <CardHeader>
                <CardTitle className="font-display text-2xl">Recent drafts</CardTitle>
                <CardDescription className="text-stone-300/72">
                  Open an old application without losing focus on creating the next one.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/profile">
                  <Button className="w-full justify-center">Open profile</Button>
                </Link>
                <Badge variant="secondary" className="w-full justify-center">
                  {settings.provider} / {settings.defaultModel}
                </Badge>
                {applications.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-white/12 px-4 py-8 text-center text-sm text-stone-300/72">
                    No drafts yet.
                  </div>
                ) : (
                  applications.map((application) => (
                    <div key={application.id} className="rounded-[24px] border border-white/10 bg-white/8 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-stone-300/55">
                        <BriefcaseBusiness className="size-3.5" />
                        {formatDate(application.updatedAt)}
                      </div>
                      <div className="mt-2 text-base font-semibold">
                        {application.companyName} / {application.roleTitle}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {application.toggles.cv ? <Badge>CV</Badge> : null}
                        {application.toggles.coverLetter ? <Badge variant="secondary">CL</Badge> : null}
                        {application.toggles.email ? <Badge variant="secondary">Email</Badge> : null}
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Link href={`/applications/${application.id}`} className="flex-1">
                          <Button variant="secondary" className="w-full justify-center">
                            Open
                          </Button>
                        </Link>
                        <Button variant="ghost" onClick={() => void remove(application.id)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </aside>

          <Card className="border-black/5 bg-white/75 dark:border-white/8 dark:bg-white/5">
            <CardHeader>
              <CardTitle className="font-display text-3xl">Start a new application</CardTitle>
              <CardDescription>
                Paste the full job description, choose the outputs you need, and create a draft that starts with your current provider and model. You can switch them inside the application later.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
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
                  className="min-h-[22rem]"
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
                  <div key={key} className="flex items-center justify-between gap-4">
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

              <Button onClick={() => void handleCreate()} disabled={isCreating}>
                {isCreating ? <LoaderCircle className="animate-spin" /> : <Plus />}
                Create draft
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </SiteShell>
  );
}
