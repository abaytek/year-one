"use client";

import * as React from "react";
import { CalendarRange } from "lucide-react";
import type { DateFormatPreference } from "@/lib/types";
import {
  addDaysToKey,
  cn,
  formatDateWithPreference,
  getDaysInMonth,
  toDateKeyFromParts,
} from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { CalendarPopover } from "./calendar-popover";
import { DateInputTrigger } from "./date-input-trigger";
import { Button } from "./button";

export interface DateRangeValue {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
}

export interface DateRangePreset {
  id: string;
  label: string;
  getRange: (todayKey: string) => DateRangeValue;
}

export function buildDefaultRangePresets(): DateRangePreset[] {
  return [
    {
      id: "today",
      label: "Today",
      getRange: (today) => ({ start: today, end: today }),
    },
    {
      id: "yesterday",
      label: "Yesterday",
      getRange: (today) => {
        const y = addDaysToKey(today, -1);
        return { start: y, end: y };
      },
    },
    {
      id: "last_7",
      label: "Last 7 days",
      getRange: (today) => ({ start: addDaysToKey(today, -6), end: today }),
    },
    {
      id: "last_30",
      label: "Last 30 days",
      getRange: (today) => ({ start: addDaysToKey(today, -29), end: today }),
    },
    {
      id: "this_month",
      label: "This month",
      getRange: (today) => {
        const y = Number(today.slice(0, 4));
        const m = Number(today.slice(5, 7)) - 1;
        return {
          start: toDateKeyFromParts(y, m, 1),
          end: toDateKeyFromParts(y, m, getDaysInMonth(y, m)),
        };
      },
    },
    {
      id: "prev_month",
      label: "Previous month",
      getRange: (today) => {
        const y0 = Number(today.slice(0, 4));
        const m0 = Number(today.slice(5, 7)) - 1;
        const y = m0 === 0 ? y0 - 1 : y0;
        const m = m0 === 0 ? 11 : m0 - 1;
        return {
          start: toDateKeyFromParts(y, m, 1),
          end: toDateKeyFromParts(y, m, getDaysInMonth(y, m)),
        };
      },
    },
    {
      id: "this_year",
      label: "This year",
      getRange: (today) => {
        const y = today.slice(0, 4);
        return { start: `${y}-01-01`, end: `${y}-12-31` };
      },
    },
  ];
}

export interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  todayKey: string;
  dateFormat?: DateFormatPreference;
  weekStartDay?: 0 | 1;
  presets?: DateRangePreset[];
  size?: "sm" | "md" | "lg";
  align?: "start" | "center" | "end";
  placeholder?: string;
  className?: string;
}

export function DateRangePicker({
  value,
  onChange,
  todayKey,
  dateFormat = "MMM d, yyyy",
  weekStartDay = 1,
  presets,
  size = "sm",
  align = "end",
  placeholder = "Select date range",
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [draftStart, setDraftStart] = React.useState(value.start);
  const [draftEnd, setDraftEnd] = React.useState(value.end);
  const [hoverDate, setHoverDate] = React.useState<string | undefined>();
  const [error, setError] = React.useState("");

  const presetList = React.useMemo(
    () => presets ?? buildDefaultRangePresets(),
    [presets]
  );

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setDraftStart(value.start);
      setDraftEnd(value.end);
      setError("");
    }
  };

  const handleCalendarSelect = (dk: string) => {
    setError("");
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(dk);
      setDraftEnd("");
    } else if (dk < draftStart) {
      setDraftEnd(draftStart);
      setDraftStart(dk);
    } else {
      setDraftEnd(dk);
    }
  };

  const handleApply = () => {
    if (!draftStart || !draftEnd) {
      setError("Choose both a start and end date.");
      return;
    }
    if (draftEnd < draftStart) {
      setError("End date cannot precede start date.");
      return;
    }
    onChange({ start: draftStart, end: draftEnd });
    setOpen(false);
  };

  const displayLabel =
    value.start && value.end
      ? value.start === value.end
        ? formatDateWithPreference(value.start, dateFormat)
        : `${formatDateWithPreference(value.start, dateFormat)} – ${formatDateWithPreference(value.end, dateFormat)}`
      : "";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <DateInputTrigger
          icon={<CalendarRange className="h-4 w-4" />}
          valueLabel={displayLabel}
          placeholder={placeholder}
          size={size}
          open={open}
          className={cn("w-full sm:w-auto sm:min-w-[220px]", className)}
        />
      </PopoverTrigger>
      <PopoverContent align={align} className="p-0 w-[calc(100vw-2rem)] sm:w-auto max-w-[520px]">
        <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          {/* Presets */}
          <div className="p-2.5 flex flex-row sm:flex-col flex-wrap gap-1 sm:w-40">
            <p className="hidden sm:block px-2 pt-1 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
              Presets
            </p>
            {presetList.map((preset) => {
              const r = preset.getRange(todayKey);
              const isActive = draftStart === r.start && draftEnd === r.end;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDraftStart(r.start);
                    setDraftEnd(r.end);
                    setError("");
                    onChange(r);
                    setOpen(false);
                  }}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer whitespace-nowrap",
                    isActive
                      ? "bg-[linear-gradient(135deg,rgba(25,25,182,0.28)_0%,rgba(139,92,246,0.2)_100%)] text-[var(--text-primary)] font-medium"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Calendar */}
          <div className="flex flex-col">
            <CalendarPopover
              rangeStart={draftStart}
              rangeEnd={draftEnd}
              hoverDate={hoverDate}
              todayKey={todayKey}
              weekStartDay={weekStartDay}
              onSelectDate={handleCalendarSelect}
              onHoverDate={setHoverDate}
              showTodayButton={false}
              className="mx-auto"
            />
            {error && (
              <p className="px-4 pb-2 text-[11px] text-red-400" role="alert">
                {error}
              </p>
            )}
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-3.5 py-2.5">
              <span className="text-[11px] font-mono text-[var(--text-tertiary)] truncate pr-2">
                {draftStart || "Start"} → {draftEnd || "End"}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setDraftStart("");
                    setDraftEnd("");
                  }}
                >
                  Clear
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-3 text-xs"
                  onClick={handleApply}
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
