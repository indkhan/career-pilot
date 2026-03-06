"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, PanelsTopLeft, Settings2 } from "lucide-react";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";

const navigation = [
  {
    href: "/",
    label: "Dashboard",
    icon: PanelsTopLeft,
  },
  {
    href: "/profile",
    label: "Profile",
    icon: Settings2,
  },
];

export function SiteShell({
  children,
  eyebrow,
  title,
  description,
  actions,
}: {
  children: React.ReactNode;
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-7xl flex-col rounded-[36px] border border-black/5 bg-[var(--surface)] shadow-[0_30px_80px_-45px_rgba(0,0,0,0.35)] backdrop-blur-2xl dark:border-white/8">
        <header className="flex flex-col gap-5 border-b border-black/5 px-5 py-5 dark:border-white/8 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-stone-950 text-amber-300 dark:bg-white dark:text-stone-950">
              <FileText className="size-5" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.3em] text-[var(--muted)]">
                {eyebrow || "AI job application studio"}
              </div>
              <h1 className="font-display text-3xl tracking-tight sm:text-4xl">{title}</h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--muted)] sm:text-base">
                {description}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">{actions}</div>
        </header>

        <div className="flex flex-col gap-6 border-b border-black/5 px-5 py-4 dark:border-white/8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <nav className="flex flex-wrap gap-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition",
                    active
                      ? "border-transparent bg-stone-950 text-white dark:bg-white dark:text-stone-950"
                      : "border-black/8 bg-white/50 text-stone-700 hover:bg-white dark:border-white/8 dark:bg-white/5 dark:text-white/78 dark:hover:bg-white/8",
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <ThemeToggle />
        </div>

        <main className="flex-1 px-5 py-5 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
