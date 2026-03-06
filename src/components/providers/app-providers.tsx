"use client";

import { useEffect } from "react";
import { Toaster } from "sonner";

import { ThemeProvider } from "@/components/providers/theme-provider";
import { ensureSeedData } from "@/lib/db";

export function AppProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void ensureSeedData();
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      {children}
      <Toaster richColors position="top-right" />
    </ThemeProvider>
  );
}
