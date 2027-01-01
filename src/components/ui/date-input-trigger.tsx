"use client";

import * as React from "react";
import { ChevronDown, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DateInputTriggerProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  valueLabel?: string;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  error?: boolean;
  loading?: boolean;
  open?: boolean;
  clearable?: boolean;
  onClear?: () => void;
  hideChevron?: boolean;
}

export const DateInputTrigger = React.forwardRef<HTMLButtonElement, DateInputTriggerProps>(
  (
    {
      icon,
      valueLabel,
      placeholder = "Select...",
      size = "md",
      error = false,
      loading = false,
      open = false,
      clearable = false,
      onClear,
      hideChevron = false,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    const heightClass =
      size === "sm"
        ? "h-10 sm:h-9 px-3 sm:px-2.5 text-[13px] sm:text-xs rounded-[10px]"
        : size === "lg"
          ? "h-12 px-4 text-base sm:text-sm rounded-[12px]"
          : "h-11 px-3.5 text-base sm:text-sm rounded-[12px]";

    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled || loading}
        data-state={open ? "open" : "closed"}
        className={cn(
          "group relative inline-flex w-full items-center justify-between gap-2 border bg-[var(--bg-secondary)] text-left transition-all duration-150 cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/55 focus-visible:border-[#8B5CF6]",
          "hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]/65",
          open && "border-[#8B5CF6] ring-2 ring-[#8B5CF6]/30 bg-[var(--bg-elevated)]/60",
          error
            ? "border-red-500/70 focus-visible:ring-red-500/40 focus-visible:border-red-500"
            : "border-[var(--border-subtle)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          heightClass,
          className
        )}
        {...props}
      >
        <span className="flex min-w-0 items-center gap-2.5 flex-1">
          <span
            className={cn(
              "shrink-0 transition-colors",
              open
                ? "text-[#a78bfa]"
                : valueLabel
                  ? "text-[var(--text-secondary)] group-hover:text-[#a78bfa]"
                  : "text-[var(--text-tertiary)]"
            )}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
          </span>
          <span
            className={cn(
              "truncate tabular-nums",
              valueLabel
                ? "text-[var(--text-primary)] font-medium"
                : "text-[var(--text-tertiary)] font-normal"
            )}
          >
            {valueLabel || placeholder}
          </span>
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {clearable && valueLabel && !disabled && onClear && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear value"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onClear();
                }
              }}
              className="rounded-md p-0.5 text-[var(--text-tertiary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          {!hideChevron && (
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 text-[var(--text-tertiary)] transition-transform duration-150",
                open && "rotate-180 text-[#a78bfa]"
              )}
            />
          )}
        </span>
      </button>
    );
  }
);
DateInputTrigger.displayName = "DateInputTrigger";
