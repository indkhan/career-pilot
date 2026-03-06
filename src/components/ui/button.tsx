import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[transform,background-color,color,border-color] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60",
  {
    variants: {
      variant: {
        default:
          "bg-amber-400 text-stone-950 shadow-[0_14px_30px_-18px_rgba(251,191,36,0.9)] hover:bg-amber-300",
        secondary:
          "bg-white/8 text-white border border-white/10 hover:bg-white/12",
        ghost: "text-white/80 hover:bg-white/8 hover:text-white",
        outline:
          "border border-white/12 bg-transparent text-white hover:bg-white/8",
        destructive:
          "bg-rose-500 text-white hover:bg-rose-400 shadow-[0_14px_30px_-18px_rgba(244,63,94,0.8)]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-5",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants>) {
  return (
    <button
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
