"use client";

import * as React from "react";
import Link from "next/link";
import { Flame, Trophy, CalendarCheck2, CheckCircle2, ArrowRight, Coffee } from "lucide-react";
import { HEATMAP_LABELS } from "@/lib/constants";
import {
  computeIntensityLevel,
  computeStreaksWithRestDays,
  isScheduledRestDay,
} from "@/lib/services/daily.service";
import type {
  Activity,
  DailyEntry,
  Goal,
  Habit,
  HabitLog,
  ScoringConfig,
} from "@/lib/types";
import {
  cn,
  formatDisplayDate,
  getAllDatesInYear,
  getDaysInYear,
  monthLabel,
  parseDateKey,
} from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ActivityHeatmapProps {
  year: number;
  onYearChange?: (year: number) => void;
  activities: Activity[];
  habitLogs: HabitLog[];
  dailyEntries: DailyEntry[];
  goals: Goal[];
  habits: Habit[];
  scoring: ScoringConfig;
  restDays: string[];
  restWeekdays: number[];
  todayKey: string;
  compact?: boolean;
  showControls?: boolean;
}

interface DaySummary {
  date: string;
  completedCount: number;
  totalCount: number;
  score: number;
  percent: number;
  level: 0 | 1 | 2 | 3 | 4;
  isRestDay: boolean;
  isToday: boolean;
  items: Array<{ title: string; kind: "activity" | "habit" }>;
}

export function ActivityHeatmap({
  year,
  onYearChange,
  activities,
  habitLogs,
  dailyEntries,
  goals,
  habits,
  scoring,
  restDays,
  restWeekdays,
  todayKey,
  compact = false,
  showControls = true,
}: ActivityHeatmapProps) {
  const [filterMode, setFilterMode] = React.useState<string>("all");
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);

  const entryMap = React.useMemo(
    () => new Map(dailyEntries.map((e) => [e.date, e])),
    [dailyEntries]
  );

  const allDates = React.useMemo(() => getAllDatesInYear(year), [year]);

  const { dayMap, streaks } = React.useMemo(() => {
    const map = new Map<string, DaySummary>();
    const activeDates = new Set<string>();
    let totalCompleted = 0;

    // Group activities & habit logs by date according to filterMode
    const actsByDate = new Map<string, Activity[]>();
    const logsByDate = new Map<string, HabitLog[]>();

    const isGoalFilter = filterMode.startsWith("goal:");
    const isHabitFilter = filterMode.startsWith("habit:");
    const targetId = filterMode.includes(":") ? filterMode.split(":")[1] : "";

    if (!isHabitFilter) {
      for (const a of activities) {
        if (!a.date.startsWith(`${year}-`)) continue;
        if (isGoalFilter && a.goalId !== targetId) continue;
        const arr = actsByDate.get(a.date) ?? [];
        arr.push(a);
        actsByDate.set(a.date, arr);
      }
    }

    if (!isGoalFilter) {
      for (const l of habitLogs) {
        if (!l.date.startsWith(`${year}-`)) continue;
        if (isHabitFilter && l.habitId !== targetId) continue;
        const arr = logsByDate.get(l.date) ?? [];
        arr.push(l);
        logsByDate.set(l.date, arr);
      }
    }

    const habitNameMap = new Map(habits.map((h) => [h.id, h.name]));

    for (const d of allDates) {
      const entry = entryMap.get(d);
      const rest = isScheduledRestDay(d, restDays, restWeekdays, entry?.isRestDay);
      const dActs = actsByDate.get(d) ?? [];
      const dLogs = logsByDate.get(d) ?? [];

      const completedActs = dActs.filter((a) => a.status === "completed");
      const activeActs = dActs.filter((a) => a.status !== "skipped");
      const completedLogs = dLogs.filter((l) => l.completed);

      const completedCount = completedActs.length + completedLogs.length;
      const totalCount = activeActs.length + completedLogs.length;
      const score =
        Math.round(
          (completedActs.reduce((s, a) => s + (a.weight || 1), 0) + completedLogs.length) *
            10
        ) / 10;

      const denom = isHabitFilter
        ? 1
        : Math.max(scoring.dailyActivityTarget || activeActs.length || 1, 1);
      const percent = Math.min(Math.round((completedCount / denom) * 100), 100);
      const level = isHabitFilter
        ? ((completedCount > 0 ? 4 : 0) as 0 | 4)
        : computeIntensityLevel(score, percent, completedCount, scoring);

      if (completedCount > 0) {
        activeDates.add(d);
        totalCompleted += completedCount;
      }

      map.set(d, {
        date: d,
        completedCount,
        totalCount,
        score,
        percent,
        level,
        isRestDay: rest,
        isToday: d === todayKey,
        items: [
          ...completedActs.map((a) => ({ title: a.title, kind: "activity" as const })),
          ...completedLogs.map((l) => ({
            title: habitNameMap.get(l.habitId) ?? "Habit",
            kind: "habit" as const,
          })),
        ],
      });
    }

    const streakStats = computeStreaksWithRestDays(
      activeDates,
      (d) => map.get(d)?.isRestDay ?? false,
      todayKey,
      allDates,
      totalCompleted
    );

    return { dayMap: map, streaks: streakStats };
  }, [
    activities,
    habitLogs,
    allDates,
    entryMap,
    filterMode,
    habits,
    restDays,
    restWeekdays,
    scoring,
    todayKey,
    year,
  ]);

  // Build week columns (Sunday..Saturday)
  const { weeks, monthHeaders } = React.useMemo(() => {
    const firstDow = parseDateKey(allDates[0]).getUTCDay();
    const padded: Array<DaySummary | null> = Array.from({ length: firstDow }, () => null);
    for (const d of allDates) {
      padded.push(dayMap.get(d) ?? null);
    }
    while (padded.length % 7 !== 0) padded.push(null);

    const cols: Array<Array<DaySummary | null>> = [];
    for (let i = 0; i < padded.length; i += 7) cols.push(padded.slice(i, i + 7));

    const seen = new Set<number>();
    const headers: Array<{ month: string; weekIndex: number }> = [];
    cols.forEach((col, weekIndex) => {
      for (const cell of col) {
        if (!cell) continue;
        const m = Number(cell.date.slice(5, 7)) - 1;
        const day = Number(cell.date.slice(8, 10));
        if (!seen.has(m) && (day === 1 || weekIndex === 0)) {
          seen.add(m);
          headers.push({ month: monthLabel(m), weekIndex });
        }
      }
    });

    return { weeks: cols, monthHeaders: headers };
  }, [allDates, dayMap]);

  const selectedDay = selectedDate ? dayMap.get(selectedDate) : undefined;
  const cellSize = compact ? "h-[11px] w-[11px]" : "h-[13px] w-[13px]";
  const colStep = compact ? 14 : 16;

  return (
    <div className="space-y-4">
      {showControls && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filterMode} onValueChange={setFilterMode}>
              <SelectTrigger className="h-8 w-48 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All activities &amp; habits</SelectItem>
                {goals.map((g) => (
                  <SelectItem key={g.id} value={`goal:${g.id}`}>
                    Goal: {g.name}
                  </SelectItem>
                ))}
                {habits.map((h) => (
                  <SelectItem key={h.id} value={`habit:${h.id}`}>
                    Habit: {h.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {onYearChange && (
            <Select value={String(year)} onValueChange={(v) => onYearChange(Number(v))}>
              <SelectTrigger className="h-8 w-24 text-xs font-mono">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[year - 1, year, year + 1].map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {/* Streak KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)]">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-secondary)]">Current Streak</p>
            <p className="text-base font-semibold font-mono tabular-nums">
              {streaks.currentStreak}d
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-secondary)]">Longest Streak</p>
            <p className="text-base font-semibold font-mono tabular-nums">
              {streaks.longestStreak}d
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)]">
            <CalendarCheck2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-secondary)]">Active Days</p>
            <p className="text-base font-semibold font-mono tabular-nums">
              {streaks.totalActiveDays}
              <span className="text-[11px] font-normal text-[var(--text-tertiary)]">
                /{getDaysInYear(year)}
              </span>
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-secondary)]">Completed</p>
            <p className="text-base font-semibold font-mono tabular-nums">
              {streaks.totalCompletedActivities}
            </p>
          </div>
        </div>
      </div>

      {/* Heatmap Matrix */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 overflow-x-auto">
        <div className="inline-block min-w-max">
          <div className="flex pl-8 pb-1.5 relative h-5">
            {monthHeaders.map((h) => (
              <span
                key={`${h.month}-${h.weekIndex}`}
                className="text-[10px] text-[var(--text-tertiary)] absolute top-0 whitespace-nowrap"
                style={{ left: `${32 + h.weekIndex * colStep}px` }}
              >
                {h.month}
              </span>
            ))}
          </div>

          <div className="flex gap-[3px]">
            <div className="flex flex-col gap-[3px] pr-2 text-[10px] text-[var(--text-tertiary)] select-none w-7 shrink-0">
              {["", "Mon", "", "Wed", "", "Fri", ""].map((lbl, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "flex items-center justify-end",
                    compact ? "h-[11px]" : "h-[13px]"
                  )}
                >
                  {lbl}
                </div>
              ))}
            </div>

            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((cell, dIdx) => {
                  if (!cell) return <div key={dIdx} className={cellSize} />;
                  return (
                    <Tooltip key={cell.date}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setSelectedDate(cell.date)}
                          style={{ backgroundColor: `var(--heat-${cell.level})` }}
                          className={cn(
                            cellSize,
                            "rounded-[3px] transition-transform hover:scale-125 hover:z-10 relative focus:outline-none cursor-pointer",
                            cell.isRestDay && cell.level === 0 && "border border-dashed border-[var(--border-strong)]",
                            cell.isToday && "ring-1 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-secondary)]"
                          )}
                          aria-label={`${cell.date}: ${cell.isRestDay ? "Rest day" : HEATMAP_LABELS[cell.level]}`}
                        />
                      </TooltipTrigger>
                      <TooltipContent side="top" className="space-y-0.5 text-[11px]">
                        <div className="font-medium">
                          {formatDisplayDate(cell.date, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </div>
                        {cell.isRestDay && cell.completedCount === 0 ? (
                          <div className="text-[var(--text-secondary)]">
                            Scheduled rest day (streak protected)
                          </div>
                        ) : (
                          <div className="text-[var(--text-secondary)] font-mono tabular-nums">
                            {cell.completedCount} completed · {cell.percent}% · {cell.score} pts
                          </div>
                        )}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-tertiary)]">
            <span className="inline-flex items-center gap-1.5">
              <Coffee className="h-3 w-3" />
              {streaks.totalRestDays} rest day{streaks.totalRestDays === 1 ? "" : "s"} protected
            </span>
            <div className="flex items-center gap-1.5">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className="h-[11px] w-[11px] rounded-[2px] inline-block"
                  style={{ backgroundColor: `var(--heat-${lvl})` }}
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>
      </div>

      {/* Day Detail Dialog */}
      <Dialog open={Boolean(selectedDate)} onOpenChange={(o) => !o && setSelectedDate(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedDate ? formatDisplayDate(selectedDate) : "Day Details"}
            </DialogTitle>
            <DialogDescription>
              {selectedDay?.isRestDay && selectedDay.completedCount === 0
                ? "Scheduled rest day — your streak is protected."
                : `${selectedDay?.completedCount ?? 0} completed · ${selectedDay?.percent ?? 0}% daily score`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant={selectedDay && selectedDay.level >= 3 ? "success" : "secondary"}>
                Level {selectedDay?.level ?? 0} · {HEATMAP_LABELS[selectedDay?.level ?? 0]}
              </Badge>
              {selectedDay?.isRestDay && <Badge variant="accent">Rest Day</Badge>}
            </div>

            {selectedDay && selectedDay.items.length > 0 ? (
              <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                {selectedDay.items.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs"
                  >
                    <span className="truncate">{item.title}</span>
                    <Badge variant="outline" className="capitalize">
                      {item.kind}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 text-center text-xs text-[var(--text-tertiary)]">
                No completed items recorded on this date.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setSelectedDate(null)}>
              Close
            </Button>
            {selectedDate && (
              <Button asChild size="sm">
                <Link href={`/tracker?date=${selectedDate}`}>
                  Open Tracker
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
