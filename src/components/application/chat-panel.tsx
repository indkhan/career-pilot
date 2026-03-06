"use client";

import { Bot, LoaderCircle, SendHorizontal, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea, ScrollAreaViewport, ScrollBar } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import type { ApplicationDraft } from "@/lib/types";

export function ChatPanel({
  draft,
  loadingAction,
  chatInput,
  setChatInput,
  onSend,
}: {
  draft: ApplicationDraft;
  loadingAction: string | null;
  chatInput: string;
  setChatInput: (value: string) => void;
  onSend: (value: string) => Promise<void>;
}) {
  return (
    <Card className="h-full border-white/8 bg-white/[0.04] text-white">
      <CardHeader>
        <CardTitle>AI conversation</CardTitle>
        <CardDescription className="text-white/55">
          Discuss what should change in the CV before generating any final documents.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid h-[calc(100vh-18rem)] gap-4 xl:h-full xl:grid-rows-[auto_minmax(0,1fr)_auto]">
        <div className="rounded-[24px] border border-white/10 bg-black/15 p-4">
          <div className="text-xs uppercase tracking-[0.24em] text-white/40">Job description</div>
          <div className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-sm text-white/70">
            {draft.jobDescription}
          </div>
        </div>

        <ScrollArea className="min-h-0 rounded-[28px] border border-white/10 bg-black/15">
          <ScrollAreaViewport className="space-y-4 p-4">
            {draft.messages.length === 0 ? (
              <div className="flex h-full min-h-52 flex-col items-center justify-center gap-4 text-center text-white/60">
                <Bot className="size-10 text-amber-400" />
                <div className="max-w-md text-sm">
                  Ask the AI to analyze the job description and tell you exactly what should change in the CV.
                </div>
                <Button onClick={() => void onSend("Analyze this job description against my profile and tell me what I should change in the CV.")}>
                  <Sparkles />
                  Analyze the job description
                </Button>
              </div>
            ) : (
              draft.messages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[92%] rounded-[24px] px-4 py-3 text-sm ${
                    message.role === "assistant"
                      ? "bg-white/8 text-white"
                      : "ml-auto bg-amber-300 text-stone-950"
                  }`}
                >
                  <div className="mb-1 text-[11px] uppercase tracking-[0.2em] opacity-60">
                    {message.role === "assistant" ? "AI" : "You"}
                  </div>
                  <div className="whitespace-pre-wrap">{message.content}</div>
                </div>
              ))
            )}
          </ScrollAreaViewport>
          <ScrollBar />
        </ScrollArea>

        <div className="space-y-3 rounded-[28px] border border-white/10 bg-black/15 p-4">
          <Textarea
            className="min-h-28 border-white/10 bg-white/[0.03] text-white"
            placeholder="Ask for stronger positioning, sharper bullets, or changes in tone."
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
          />
          <div className="flex justify-end">
            <Button onClick={() => void onSend(chatInput)} disabled={!chatInput.trim() || loadingAction === "chat"}>
              {loadingAction === "chat" ? <LoaderCircle className="animate-spin" /> : <SendHorizontal />}
              Send
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
