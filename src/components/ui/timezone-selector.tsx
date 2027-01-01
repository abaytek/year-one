"use client";

import * as React from "react";
import { Globe, Search, Check } from "lucide-react";
import { COMMON_TIMEZONES } from "@/lib/constants";
import {
  cn,
  getAllSupportedTimezones,
  getCurrentTimeHHMM,
  getTimezoneOffsetLabel,
} from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { DateInputTrigger } from "./date-input-trigger";
import { Input } from "./input";

export interface TimeZoneSelectorProps {
  value: string;
  onChange: (timezone: string) => void;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function TimeZoneSelector({
  value,
  onChange,
  size = "md",
  className,
}: TimeZoneSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const allZones = React.useMemo(() => {
    const supported = getAllSupportedTimezones();
    const merged = Array.from(new Set([value, ...COMMON_TIMEZONES, ...supported])).filter(Boolean);
    return merged;
  }, [value]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allZones.slice(0, 60);
    return allZones.filter((tz) => tz.toLowerCase().includes(q)).slice(0, 60);
  }, [allZones, query]);

  const activeOffset = getTimezoneOffsetLabel(value);
  const triggerLabel = value
    ? `${value.replace(/_/g, " ")}${activeOffset ? ` (${activeOffset})` : ""}`
    : "";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <DateInputTrigger
          icon={<Globe className="h-4 w-4" />}
          valueLabel={triggerLabel}
          placeholder="Select timezone"
          size={size}
          open={open}
          className={className}
          aria-label="Select timezone"
        />
      </PopoverTrigger>
      <PopoverContent align="start" className="p-2 w-[calc(100vw-2rem)] sm:w-[340px]">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-tertiary)]" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city or timezone..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
          {filtered.length === 0 ? (
            <p className="py-5 text-center text-xs text-[var(--text-tertiary)]">
              No matching timezone found.
            </p>
          ) : (
            filtered.map((tz) => {
              const selected = tz === value;
              const offset = getTimezoneOffsetLabel(tz);
              const localNow = open ? getCurrentTimeHHMM(tz) : "";
              return (
                <button
                  key={tz}
                  type="button"
                  onClick={() => {
                    onChange(tz);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                    selected
                      ? "bg-[linear-gradient(135deg,rgba(25,25,182,0.28)_0%,rgba(139,92,246,0.2)_100%)] text-[var(--text-primary)] font-medium"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <Check
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        selected ? "text-[#a78bfa]" : "text-transparent"
                      )}
                    />
                    <span className="truncate">{tz.replace(/_/g, " ")}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--text-tertiary)] tabular-nums">
                    {offset} {localNow}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
