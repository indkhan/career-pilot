"use client";

import { useMemo } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-is-mobile";

export function DocumentPreview({
  open,
  onOpenChange,
  title,
  pdfUrl,
  onDownload,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  pdfUrl: string;
  onDownload: () => void;
}) {
  const isMobile = useIsMobile();

  const contentClassName = useMemo(
    () =>
      isMobile
        ? "inset-0 left-0 top-0 h-screen max-h-screen w-screen translate-x-0 translate-y-0 rounded-none"
        : "h-[88vh]",
    [isMobile],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={contentClassName}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Preview the compiled PDF and download the latest artifact.</DialogDescription>
        </DialogHeader>
        <div className="flex h-full flex-col gap-4 p-6 pt-0">
          <div className="flex justify-end">
            <Button onClick={onDownload}>Download PDF</Button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden rounded-[24px] border border-white/10">
            <iframe title={title} src={pdfUrl} className="h-full w-full bg-white" />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
