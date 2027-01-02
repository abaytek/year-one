"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronDown, CalendarDays, CalendarRange, Repeat, Hash } from "lucide-react";
import type { HabitFrequency, PriorityLevel } from "@/lib/types";
import { PRIORITY_META } from "@/lib/constants";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Clean grouped form surface used inside creation & editing dialogs. */
export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 p-3.5 sm:p-4 space-y-3",
        className
      )}
    >
      {(title || description) && (
        <div className="space-y-0.5">
          {title && (
            <p className="text-xs font-semibold text-[var(--text-primary)]">{title}</p>
          )}
          {description && (
            <p className="text-[11px] text-[var(--text-tertiary)]">{description}</p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

/** Label + optional badge + helper hint + accessible inline error. */
export function FormField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={htmlFor} className="inline-flex items-center gap-1">
          <span>{label}</span>
          {required && (
            <span className="text-[var(--accent)]" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {optional && (
          <span className="text-[11px] text-[var(--text-tertiary)]">Optional</span>
        )}
      </div>
      {children}
      {hint && !error && (
        <p className="text-[11px] text-[var(--text-tertiary)] leading-snug">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-400 font-medium leading-snug">
          {error}
        </p>
      )}
    </div>
  );
}

/** Smooth collapsible progressive-disclosure section for optional/advanced fields. */
export function FormDisclosure({
  label,
  summary,
  defaultOpen = false,
  children,
  className,
}: {
  label: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 overflow-hidden",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-[var(--bg-elevated)]/55 cursor-pointer"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--text-primary)]">{label}</p>
          {summary && !open && (
            <p className="text-[11px] text-[var(--text-tertiary)] truncate">{summary}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform duration-200",
            open && "rotate-180 text-[var(--accent)]"
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-[var(--border-subtle)] px-3.5 py-3.5 space-y-3">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One-tap suggestion chips that fill a field without forcing preset choices. */
export function InlineExampleChips({
  examples,
  onSelect,
  label = "Ideas",
}: {
  examples: string[];
  onSelect: (value: string) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      <span className="text-[11px] text-[var(--text-tertiary)] mr-0.5">{label}:</span>
      {examples.map((ex) => (
        <button
          key={ex}
          type="button"
          onClick={() => onSelect(ex)}
          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent)]/60 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {ex}
        </button>
      ))}
    </div>
  );
}

/** Visual 3-pill priority picker — faster and clearer than a dropdown. */
export function PrioritySelector({
  value,
  onChange,
}: {
  value: PriorityLevel;
  onChange: (next: PriorityLevel) => void;
}) {
  const options: PriorityLevel[] = ["low", "medium", "high"];
  return (
    <div role="radiogroup" aria-label="Priority" className="grid grid-cols-3 gap-2">
      {options.map((p) => {
        const meta = PRIORITY_META[p];
        const active = value === p;
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(p)}
            className={cn(
              "flex h-10 sm:h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer touch-manipulation",
              active
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-sm"
                : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
            )}
          >
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: meta.color }}
              aria-hidden="true"
            />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Accessible color swatch selector with checkmark + ring (never color-only). */
export function ColorSelector({
  swatches,
  value,
  onChange,
}: {
  swatches: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Accent color" className="flex flex-wrap gap-2">
      {swatches.map((sw) => {
        const active = value === sw;
        return (
          <button
            key={sw}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`Choose color ${sw}`}
            onClick={() => onChange(sw)}
            className={cn(
              "flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-full cursor-pointer transition-transform touch-manipulation",
              active &&
                "ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-card)] scale-105"
            )}
            style={{ backgroundColor: sw }}
          >
            {active && <Check className="h-3.5 w-3.5 text-white drop-shadow" strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}

const FREQUENCY_CARDS: Array<{
  id: HabitFrequency;
  label: string;
  desc: string;
  icon: React.ElementType;
}> = [
  { id: "daily", label: "Every day", desc: "Daily routine", icon: Repeat },
  { id: "weekdays", label: "Specific days", desc: "Mon, Wed, Fri...", icon: CalendarDays },
  { id: "weekly", label: "Weekly", desc: "Times per week", icon: CalendarRange },
  { id: "custom_interval", label: "Every few days", desc: "Custom gap", icon: Hash },
];

/** Visual 2x2 card picker for Habit schedule frequency. */
export function FrequencySelector({
  value,
  onChange,
}: {
  value: HabitFrequency;
  onChange: (next: HabitFrequency) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Habit frequency" className="grid grid-cols-2 gap-2">
      {FREQUENCY_CARDS.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer touch-manipulation",
              active
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
              )}
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-tight truncate">{opt.label}</p>
              <p className="text-[11px] text-[var(--text-tertiary)] truncate">{opt.desc}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
