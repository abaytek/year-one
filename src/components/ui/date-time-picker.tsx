"use client";

import * as React from "react";
import { CalendarClock, Globe } from "lucide-react";
import type { DateFormatPreference, TimeFormatPreference } from "@/lib/types";
import {
  formatDateWithPreference,
  formatTimeDisplay,
  getTimezoneOffsetLabel,
  isValidDateKey,
} from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { CalendarPopover } from "./calendar-popover";
import { TimePicker } from "./time-picker";
import { DateInputTrigger } from "./date-input-trigger";
import { Button } from "./button";

export interface DateTimePickerProps {
  date: string;
  time: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  todayKey: string;
  dateFormat?: DateFormatPreference;
  timeFormat?: TimeFormatPreference;
  timezone?: string;
  weekStartDay?: 0 | 1;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function DateTimePicker({
  date,
  time,
  onDateChange,
  onTimeChange,
  todayKey,
  dateFormat = "MMM d, yyyy",
  timeFormat = "12h",
  timezone = "UTC",
  weekStartDay = 1,
  placeholder = "Schedule date & time",
  size = "md",
  className,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);

  const label =
    date && isValidDateKey(date)
      ? `${formatDateWithPreference(date, dateFormat)}${
          time ? ` · ${formatTimeDisplay(time, timeFormat)}` : ""
        }`
      : "";

  const offset = getTimezoneOffsetLabel(timezone);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <DateInputTrigger
          icon={<CalendarClock className="h-4 w-4" />}
          valueLabel={label}
          placeholder={placeholder}
          size={size}
          open={open}
          clearable={Boolean(date || time)}
          onClear={() => {
            onDateChange("");
            onTimeChange("");
          }}
          className={className}
        />
      </PopoverTrigger>
      <PopoverContent align="start" className="p-0 w-[calc(100vw-2rem)] sm:w-auto max-w-[560px]">
        <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          <CalendarPopover
            selectedDate={date && isValidDateKey(date) ? date : undefined}
            todayKey={todayKey}
            weekStartDay={weekStartDay}
            onSelectDate={onDateChange}
            showClearButton={false}
          />
          <div className="p-4 flex flex-col justify-between gap-4 sm:w-[232px]">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Start time <span className="text-[var(--text-tertiary)]">(optional)</span>
                </p>
                <TimePicker
                  value={time}
                  onChange={onTimeChange}
                  timeFormat={timeFormat}
                  timezone={timezone}
                  size="sm"
                  placeholder="No specific time"
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-2 text-[11px] text-[var(--text-tertiary)]">
                <Globe className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {timezone}
                  {offset ? ` (${offset})` : ""}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-[var(--text-tertiary)]"
                onClick={() => {
                  onDateChange("");
                  onTimeChange("");
                  setOpen(false);
                }}
              >
                Clear
              </Button>
              <Button type="button" size="sm" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
