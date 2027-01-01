"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import {
  addDaysToKey,
  cn,
  formatDisplayDate,
  getDaysInMonth,
  monthFullLabel,
  parseDateKey,
  toDateKeyFromParts,
  weekdayShortLabel,
} from "@/lib/utils";
import { MonthYearPicker } from "./month-year-picker";
import { Button } from "./button";

export interface CalendarPopoverProps {
  selectedDate?: string; // YYYY-MM-DD
  rangeStart?: string;
  rangeEnd?: string;
  hoverDate?: string;
  todayKey: string;
  weekStartDay?: 0 | 1;
  minDate?: string;
  maxDate?: string;
  onSelectDate: (dateKey: string) => void;
  onHoverDate?: (dateKey: string | undefined) => void;
  onClear?: () => void;
  showTodayButton?: boolean;
  showClearButton?: boolean;
  className?: string;
}

export function CalendarPopover({
  selectedDate,
  rangeStart,
  rangeEnd,
  hoverDate,
  todayKey,
  weekStartDay = 1,
  minDate,
  maxDate,
  onSelectDate,
  onHoverDate,
  onClear,
  showTodayButton = true,
  showClearButton = false,
  className,
}: CalendarPopoverProps) {
  const initialAnchor = selectedDate || rangeStart || todayKey;
  const [viewYear, setViewYear] = React.useState(
    () => Number(initialAnchor.slice(0, 4)) || 2027
  );
  const [viewMonth, setViewMonth] = React.useState(
    () => Math.max((Number(initialAnchor.slice(5, 7)) || 1) - 1, 0)
  );
  const [pickingMonthYear, setPickingMonthYear] = React.useState(false);
  const [direction, setDirection] = React.useState<1 | -1>(1);
  const [focusedDate, setFocusedDate] = React.useState<string>(initialAnchor);

  const weekdayLabels = React.useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekdayShortLabel((weekStartDay + i) % 7)),
    [weekStartDay]
  );

  const cells = React.useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const leading = (firstDow - weekStartDay + 7) % 7;
    const daysInCurr = getDaysInMonth(viewYear, viewMonth);
    const items: Array<{ key: string; day: number; outside: boolean }> = [];

    for (let i = leading - 1; i >= 0; i--) {
      const dk = toDateKeyFromParts(viewYear, viewMonth, -i);
      items.push({ key: dk, day: Number(dk.slice(8, 10)), outside: true });
    }
    for (let d = 1; d <= daysInCurr; d++) {
      const dk = toDateKeyFromParts(viewYear, viewMonth, d);
      items.push({ key: dk, day: d, outside: false });
    }
    let trailing = 1;
    while (items.length < 42) {
      const dk = toDateKeyFromParts(viewYear, viewMonth + 1, trailing);
      items.push({ key: dk, day: trailing, outside: true });
      trailing += 1;
    }
    return items;
  }, [viewYear, viewMonth, weekStartDay]);

  const isDisabled = React.useCallback(
    (dk: string) => Boolean((minDate && dk < minDate) || (maxDate && dk > maxDate)),
    [minDate, maxDate]
  );

  const goPrevMonth = () => {
    setDirection(-1);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setDirection(1);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToDate = (dk: string) => {
    setViewYear(Number(dk.slice(0, 4)));
    setViewMonth(Math.max(Number(dk.slice(5, 7)) - 1, 0));
    setFocusedDate(dk);
  };

  const handleKeyDown = (e: React.KeyboardEvent, dk: string) => {
    let delta = 0;
    if (e.key === "ArrowLeft") delta = -1;
    else if (e.key === "ArrowRight") delta = 1;
    else if (e.key === "ArrowUp") delta = -7;
    else if (e.key === "ArrowDown") delta = 7;
    else if (e.key === "Home") delta = -parseDateKey(dk).getUTCDay();
    else if (e.key === "End") delta = 6 - parseDateKey(dk).getUTCDay();
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isDisabled(dk)) onSelectDate(dk);
      return;
    } else {
      return;
    }

    e.preventDefault();
    const next = addDaysToKey(dk, delta);
    jumpToDate(next);
  };

  // Normalize range preview
  const effectiveEnd = rangeEnd || (rangeStart && hoverDate && hoverDate >= rangeStart ? hoverDate : undefined);
  const effectiveStart =
    rangeStart && hoverDate && !rangeEnd && hoverDate < rangeStart ? hoverDate : rangeStart;
  const effectiveMaxEnd =
    rangeStart && hoverDate && !rangeEnd && hoverDate < rangeStart ? rangeStart : effectiveEnd;

  return (
    <div className={cn("w-[292px] max-w-full p-3.5 select-none", className)}>
      {/* Top Month/Year Header */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={() => setPickingMonthYear((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          aria-expanded={pickingMonthYear}
        >
          <span>
            {monthFullLabel(viewMonth)} {viewYear}
          </span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 text-[var(--text-tertiary)] transition-transform",
              pickingMonthYear && "rotate-180 text-[#a78bfa]"
            )}
          />
        </button>

        {!pickingMonthYear && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {pickingMonthYear ? (
        <MonthYearPicker
          year={viewYear}
          monthIndex={viewMonth}
          onSelect={(y, m) => {
            setViewYear(y);
            setViewMonth(m);
            setPickingMonthYear(false);
          }}
        />
      ) : (
        <>
          {/* Weekday labels */}
          <div className="grid grid-cols-7 mb-1.5">
            {weekdayLabels.map((lbl) => (
              <div
                key={lbl}
                className="flex h-7 items-center justify-center text-[10px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]"
              >
                {lbl.slice(0, 2)}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${viewYear}-${viewMonth}`}
              initial={{ opacity: 0, x: direction * 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -12 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              className="grid grid-cols-7 gap-y-1"
              role="grid"
              aria-label={`${monthFullLabel(viewMonth)} ${viewYear}`}
              onMouseLeave={() => onHoverDate?.(undefined)}
            >
              {cells.map((cell) => {
                const disabled = isDisabled(cell.key);
                const isToday = cell.key === todayKey;
                const isSingleSelected = selectedDate === cell.key;
                const isRangeStart = Boolean(effectiveStart && cell.key === effectiveStart);
                const isRangeEnd = Boolean(effectiveMaxEnd && cell.key === effectiveMaxEnd);
                const inRange = Boolean(
                  effectiveStart &&
                    effectiveMaxEnd &&
                    cell.key > effectiveStart &&
                    cell.key < effectiveMaxEnd
                );
                const isSelected = isSingleSelected || isRangeStart || isRangeEnd;

                return (
                  <div
                    key={cell.key}
                    className={cn(
                      "flex items-center justify-center",
                      inRange && "bg-[#4748CF]/16",
                      isRangeStart && effectiveMaxEnd && effectiveStart !== effectiveMaxEnd && "bg-gradient-to-r from-transparent to-[#4748CF]/16 rounded-l-lg",
                      isRangeEnd && effectiveStart && effectiveStart !== effectiveMaxEnd && "bg-gradient-to-l from-transparent to-[#4748CF]/16 rounded-r-lg"
                    )}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => !disabled && onSelectDate(cell.key)}
                      onMouseEnter={() => !disabled && onHoverDate?.(cell.key)}
                      onKeyDown={(e) => handleKeyDown(e, cell.key)}
                      tabIndex={focusedDate === cell.key ? 0 : -1}
                      aria-label={formatDisplayDate(cell.key)}
                      aria-pressed={isSelected}
                      aria-current={isToday ? "date" : undefined}
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-[10px] text-xs font-mono tabular-nums transition-all duration-150 cursor-pointer",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]",
                        isSelected
                          ? "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-white font-semibold shadow-[0_4px_14px_-5px_rgba(71,72,207,0.85)]"
                          : isToday
                            ? "border border-[#8B5CF6]/70 text-[var(--text-primary)] font-semibold hover:bg-[var(--bg-elevated)]"
                            : cell.outside
                              ? "text-[var(--text-tertiary)]/55 hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-secondary)]"
                              : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
                        disabled && "opacity-30 cursor-not-allowed hover:bg-transparent"
                      )}
                    >
                      {cell.day}
                    </button>
                  </div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </>
      )}

      {/* Footer Actions */}
      {(showTodayButton || (showClearButton && onClear)) && (
        <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
          {showTodayButton ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 text-xs text-[#a78bfa]"
              onClick={() => {
                jumpToDate(todayKey);
                if (!isDisabled(todayKey)) onSelectDate(todayKey);
              }}
            >
              Today
            </Button>
          ) : (
            <span />
          )}
          {showClearButton && onClear && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 text-xs text-[var(--text-tertiary)]"
              onClick={onClear}
            >
              Clear
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
