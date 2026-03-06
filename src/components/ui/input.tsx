import * as React from "react";

import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "flex h-11 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm text-white outline-none ring-0 placeholder:text-white/35 focus:border-amber-300/50",
        className,
      )}
      {...props}
    />
  );
}
