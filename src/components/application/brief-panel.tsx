"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ApplicationDraft } from "@/lib/types";

export function BriefPanel({
  draft,
  onDraftChange,
}: {
  draft: ApplicationDraft;
  onDraftChange: (draft: ApplicationDraft) => Promise<void>;
}) {
  return (
    <Card className="border-white/8 bg-white/[0.04] text-white">
      <CardHeader>
        <CardTitle>Approved brief</CardTitle>
        <CardDescription className="text-white/55">
          Lock the decisions you want every generator to follow.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="space-y-2">
          <div className="text-sm font-medium">Experience and skill emphasis</div>
          <Textarea
            value={draft.approvedBrief.emphasis.join("\n")}
            onChange={(event) =>
              void onDraftChange({
                ...draft,
                approvedBrief: {
                  ...draft.approvedBrief,
                  emphasis: event.target.value.split("\n").map((item) => item.trim()).filter(Boolean),
                },
              })
            }
          />
        </div>
        <div className="space-y-2">
          <div className="text-sm font-medium">Projects to highlight</div>
          <Textarea
            value={draft.approvedBrief.projects.join("\n")}
            onChange={(event) =>
              void onDraftChange({
                ...draft,
                approvedBrief: {
                  ...draft.approvedBrief,
                  projects: event.target.value.split("\n").map((item) => item.trim()).filter(Boolean),
                },
              })
            }
          />
        </div>
        <div className="space-y-2">
          <div className="text-sm font-medium">Motivations</div>
          <Textarea
            value={draft.approvedBrief.motivations}
            onChange={(event) =>
              void onDraftChange({
                ...draft,
                approvedBrief: {
                  ...draft.approvedBrief,
                  motivations: event.target.value,
                },
              })
            }
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <div className="text-sm font-medium">Tone</div>
            <Input
              value={draft.approvedBrief.tone}
              onChange={(event) =>
                void onDraftChange({
                  ...draft,
                  approvedBrief: {
                    ...draft.approvedBrief,
                    tone: event.target.value,
                  },
                })
              }
            />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">Email notes</div>
            <Input
              value={draft.approvedBrief.emailNotes}
              onChange={(event) =>
                void onDraftChange({
                  ...draft,
                  approvedBrief: {
                    ...draft.approvedBrief,
                    emailNotes: event.target.value,
                  },
                })
              }
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-sm font-medium">Exclusions</div>
          <Textarea
            value={draft.approvedBrief.exclusions}
            onChange={(event) =>
              void onDraftChange({
                ...draft,
                approvedBrief: {
                  ...draft.approvedBrief,
                  exclusions: event.target.value,
                },
              })
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
