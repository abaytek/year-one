import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2.5 sm:px-2 py-0.5 text-xs sm:text-[11px] font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]",
        secondary:
          "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]",
        outline:
          "border-[var(--border-strong)] bg-transparent text-[var(--text-primary)]",
        success:
          "border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)]",
        accent:
          "border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)]",
        warning:
          "border-amber-500/35 bg-amber-500/14 text-amber-800 dark:text-amber-400",
        danger:
          "border-red-500/35 bg-red-500/14 text-red-700 dark:text-red-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
