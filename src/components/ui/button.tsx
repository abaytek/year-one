import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium touch-manipulation transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_52%,#8B5CF6_100%)] text-[#F5F5F7] hover:brightness-110 shadow-[0_6px_20px_-8px_rgba(71,72,207,0.75),inset_0_1px_0_rgba(255,255,255,0.22)]",
        secondary:
          "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card)]",
        outline:
          "border border-[var(--border-strong)] bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
        ghost:
          "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
        success:
          "bg-[linear-gradient(135deg,#4c7c32_0%,#629543_60%,#74ab52_100%)] text-[#F5F5F7] hover:brightness-110 shadow-[0_6px_18px_-8px_rgba(98,149,67,0.7)]",
        destructive:
          "bg-red-500/12 text-red-400 border border-red-500/25 hover:bg-red-500/20",
      },
      size: {
        default: "h-11 sm:h-9 px-4 py-2 text-sm",
        sm: "h-10 sm:h-8 rounded-xl sm:rounded-lg px-3.5 sm:px-3 text-[13px] sm:text-xs",
        lg: "h-12 sm:h-11 rounded-xl px-6 text-[15px] sm:text-sm font-semibold",
        icon: "h-10 w-10 sm:h-9 sm:w-9",
        "icon-sm": "h-9 w-9 sm:h-7 sm:w-7 rounded-xl sm:rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
