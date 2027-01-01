"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import type { TimeFormatPreference } from "@/lib/types";
import {
  cn,
  formatTimeDisplay,
  getCurrentTimeHHMM,
  isValidTimeHHMM,
  parseTimeInput,
} from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog";
import { DateInputTrigger } from "./date-input-trigger";
import { Button } from "./button";
import { Input } from "./input";

export interface TimePickerProps {
  value: string; // HH:mm 24h or ""
  onChange: (value: string) => void;
  timeFormat?: TimeFormatPreference;
  timezone?: string;
  minuteStep?: 1 | 5 | 10 | 15 | 30;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  clearable?: boolean;
  disabled?: boolean;
  error?: string;
  id?: string;
  label?: string;
  className?: string;
  align?: "start" | "center" | "end";
}

function useIsMobile() {
  const [mobile, setMobile] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

export function TimePicker({
  value,
  onChange,
  timeFormat = "12h",
  timezone = "UTC",
  minuteStep = 5,
  placeholder = "Select time",
  size = "md",
  clearable = true,
  disabled = false,
  error,
  id,
  label = "Select time",
  className,
  align = "start",
}: TimePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [typedError, setTypedError] = React.useState("");
  const isMobile = useIsMobile();

  const validValue = value && isValidTimeHHMM(value) ? value : "";
  const formatted = validValue ? formatTimeDisplay(validValue, timeFormat) : "";

  const [currH24, currMin] = validValue
    ? validValue.split(":").map(Number)
    : [9, 0];
  const isPM = currH24 >= 12;
  const displayHour =
    timeFormat === "24h" ? currH24 : currH24 % 12 === 0 ? 12 : currH24 % 12;

  const hours = React.useMemo(
    () =>
      timeFormat === "24h"
        ? Array.from({ length: 24 }, (_, i) => i)
        : Array.from({ length: 12 }, (_, i) => i + 1),
    [timeFormat]
  );

  const minutes = React.useMemo(() => {
    const step = Math.max(minuteStep, 1);
    const list: number[] = [];
    for (let m = 0; m < 60; m += step) list.push(m);
    if (!list.includes(currMin) && validValue) {
      list.push(currMin);
      list.sort((a, b) => a - b);
    }
    return list;
  }, [minuteStep, currMin, validValue]);

  const setParts = (hourVal: number, minVal: number, pmVal: boolean) => {
    let h24 = hourVal;
    if (timeFormat === "12h") {
      if (pmVal) h24 = hourVal === 12 ? 12 : hourVal + 12;
      else h24 = hourVal === 12 ? 0 : hourVal;
    }
    const next = `${String(h24).padStart(2, "0")}:${String(minVal).padStart(2, "0")}`;
    onChange(next);
    setTyped("");
    setTypedError("");
  };

  const applyTyped = () => {
    const parsed = parseTimeInput(typed);
    if (!parsed) {
      setTypedError("Try e.g. 9:30 AM or 14:30");
      return;
    }
    onChange(parsed);
    setTyped("");
    setTypedError("");
    setOpen(false);
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setTyped(formatted);
      setTypedError("");
    }
  };

  const panel = (
    <div className="w-[264px] max-w-full p-3.5 space-y-3 mx-auto">
      {/* Direct keyboard input */}
      <div className="space-y-1">
        <div className="flex gap-1.5">
          <Input
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setTypedError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyTyped();
              }
            }}
            placeholder={timeFormat === "12h" ? "e.g. 9:30 AM" : "e.g. 09:30"}
            className="h-9 text-xs font-mono"
            aria-label="Type time"
          />
          <Button type="button" size="sm" variant="secondary" className="h-9 px-3" onClick={applyTyped}>
            Set
          </Button>
        </div>
        {typedError && <p className="text-[10px] text-red-400">{typedError}</p>}
      </div>

      {/* Selectable Columns */}
      <div className={cn("grid gap-2", timeFormat === "12h" ? "grid-cols-3" : "grid-cols-2")}>
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] text-center">
            Hr
          </p>
          <div className="h-44 overflow-y-auto pr-0.5 space-y-0.5">
            {hours.map((h) => {
              const active = validValue && displayHour === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => setParts(h, currMin, isPM)}
                  className={cn(
                    "w-full h-8 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer",
                    active
                      ? "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-white font-semibold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {String(h).padStart(2, "0")}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] text-center">
            Min
          </p>
          <div className="h-44 overflow-y-auto pr-0.5 space-y-0.5">
            {minutes.map((m) => {
              const active = validValue && currMin === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setParts(displayHour, m, isPM)}
                  className={cn(
                    "w-full h-8 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer",
                    active
                      ? "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-white font-semibold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {String(m).padStart(2, "0")}
                </button>
              );
            })}
          </div>
        </div>

        {timeFormat === "12h" && (
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] text-center">
              Period
            </p>
            <div className="space-y-1.5 pt-0.5">
              {(["AM", "PM"] as const).map((period) => {
                const active = period === "PM" ? isPM : !isPM;
                return (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setParts(displayHour, currMin, period === "PM")}
                    className={cn(
                      "w-full h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                      active && validValue
                        ? "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-white"
                        : "border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {period}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-[#a78bfa]"
          onClick={() => {
            onChange(getCurrentTimeHHMM(timezone));
            setOpen(false);
          }}
        >
          Now
        </Button>
        <div className="flex items-center gap-1">
          {clearable && validValue && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-[var(--text-tertiary)]"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </Button>
          )}
          <Button type="button" size="sm" className="h-7 px-3 text-xs" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );

  const trigger = (
    <DateInputTrigger
      id={id}
      icon={<Clock className="h-4 w-4" />}
      valueLabel={formatted}
      placeholder={placeholder}
      size={size}
      open={open}
      error={Boolean(error)}
      disabled={disabled}
      clearable={clearable}
      onClear={() => onChange("")}
      aria-label={label}
      className={className}
      onClick={isMobile ? () => handleOpenChange(true) : undefined}
    />
  );

  return (
    <div className="w-full space-y-1">
      {isMobile ? (
        <>
          {trigger}
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="top-auto bottom-0 left-0 right-0 translate-x-0 translate-y-0 max-w-none w-full rounded-b-none rounded-t-3xl p-4 pb-6">
              <DialogHeader className="pb-1">
                <DialogTitle className="text-sm">{label}</DialogTitle>
              </DialogHeader>
              {panel}
            </DialogContent>
          </Dialog>
        </>
      ) : (
        <Popover open={open} onOpenChange={handleOpenChange}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent align={align} className="p-0">
            {panel}
          </PopoverContent>
        </Popover>
      )}
      {error && (
        <p className="text-[11px] text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
