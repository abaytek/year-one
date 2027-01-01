import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors",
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
          "border-[#629543]/35 bg-[#629543]/15 text-[#88be66]",
        accent:
          "border-[#8B5CF6]/35 bg-[#8B5CF6]/14 text-[#a78bfa]",
        warning:
          "border-amber-500/30 bg-amber-500/12 text-amber-400",
        danger:
          "border-red-500/30 bg-red-500/12 text-red-400",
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
