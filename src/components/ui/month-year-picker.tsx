"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn, monthLabel } from "@/lib/utils";

export interface MonthYearPickerProps {
  year: number;
  monthIndex: number; // 0..11
  minYear?: number;
  maxYear?: number;
  onSelect: (year: number, monthIndex: number) => void;
  className?: string;
}

export function MonthYearPicker({
  year,
  monthIndex,
  minYear = 2000,
  maxYear = 2100,
  onSelect,
  className,
}: MonthYearPickerProps) {
  const [viewYear, setViewYear] = React.useState(year);

  return (
    <div className={cn("w-full space-y-3", className)}>
      {/* Year Header */}
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => setViewYear((y) => Math.max(y - 1, minYear))}
          disabled={viewYear <= minYear}
          aria-label="Previous year"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <span className="font-mono text-sm font-semibold tabular-nums">
          {viewYear}
        </span>

        <button
          type="button"
          onClick={() => setViewYear((y) => Math.min(y + 1, maxYear))}
          disabled={viewYear >= maxYear}
          aria-label="Next year"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 12 Month Grid */}
      <div className="grid grid-cols-3 gap-1.5" role="grid" aria-label="Select month">
        {Array.from({ length: 12 }, (_, idx) => {
          const isActive = viewYear === year && idx === monthIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelect(viewYear, idx)}
              aria-pressed={isActive}
              className={cn(
                "h-9 rounded-lg text-xs font-medium transition-all cursor-pointer",
                isActive
                  ? "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-white shadow-[0_4px_14px_-6px_rgba(71,72,207,0.8)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              )}
            >
              {monthLabel(idx)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
