"use client";

import * as React from "react";
import { CalendarCheck2, CheckSquare, Flame, Info, Repeat, Shield, Trophy } from "lucide-react";
import {
  buildUnifiedContributionSummary,
  type ContributionFilter,
} from "@/lib/achievements/engine";
import type {
  ContributionDay,
} from "@/lib/achievements/definitions";
import type {
  Activity,
  ChallengeDailyLog,
  DailyEntry,
  HabitLog,
  UserChallenge,
} from "@/lib/types";
import { addDaysToKey, cn, formatDisplayDate, monthLabel, parseDateKey } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type RangePreset = "30" | "90" | "365" | "year" | "custom";

interface UnifiedContributionGraphProps {
  activities?: Activity[];
  habitLogs?: HabitLog[];
  challengeLogs?: ChallengeDailyLog[];
  dailyEntries?: DailyEntry[];
  challenges?: UserChallenge[];
  /** Pre-aggregated public contribution days (used on /u/[username] without exposing private tables). */
  preAggregatedDays?: ContributionDay[];
  todayKey: string;
  readOnly?: boolean;
  showStats?: boolean;
  showFilters?: boolean;
}

const HEAT_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-[var(--heat-0)]",
  1: "bg-[var(--heat-1)]",
  2: "bg-[var(--heat-2)]",
  3: "bg-[var(--heat-3)]",
  4: "bg-[var(--heat-4)]",
};

export function UnifiedContributionGraph({
  activities = [],
  habitLogs = [],
  challengeLogs = [],
  dailyEntries = [],
  challenges = [],
  preAggregatedDays,
  todayKey,
  readOnly = false,
  showStats = true,
  showFilters = true,
}: UnifiedContributionGraphProps) {
  const currentYear = Number(todayKey.slice(0, 4)) || 2027;
  const [filter, setFilter] = React.useState<ContributionFilter>("all");
  const [preset, setPreset] = React.useState<RangePreset>("365");
  const [selectedYear, setSelectedYear] = React.useState<number>(currentYear);
  const [customStart, setCustomStart] = React.useState<string>(() => addDaysToKey(todayKey, -89));
  const [customEnd, setCustomEnd] = React.useState<string>(todayKey);
  const [selectedDay, setSelectedDay] = React.useState<ContributionDay | null>(null);

  const { startDate, endDate } = React.useMemo(() => {
    if (preset === "30") return { startDate: addDaysToKey(todayKey, -29), endDate: todayKey };
    if (preset === "90") return { startDate: addDaysToKey(todayKey, -89), endDate: todayKey };
    if (preset === "year") {
      return { startDate: `${selectedYear}-01-01`, endDate: `${selectedYear}-12-31` };
    }
    if (preset === "custom") {
      const s = customStart <= customEnd ? customStart : customEnd;
      const e = customStart <= customEnd ? customEnd : customStart;
      return { startDate: s, endDate: e };
    }
    return { startDate: addDaysToKey(todayKey, -364), endDate: todayKey };
  }, [preset, selectedYear, customStart, customEnd, todayKey]);

  const summary = React.useMemo(() => {
    if (preAggregatedDays) {
      const totalActiveDays = preAggregatedDays.filter((d) => d.totalScore > 0).length;
      const totalTasks = preAggregatedDays.reduce((s, d) => s + d.tasksCompleted, 0);
      const totalHabits = preAggregatedDays.reduce((s, d) => s + d.habitsCompleted, 0);
      const totalCh = preAggregatedDays.reduce((s, d) => s + d.challengeReqsCompleted, 0);
      const totalScore =
        Math.round(preAggregatedDays.reduce((s, d) => s + d.totalScore, 0) * 10) / 10;

      // Recompute streaks from pre-aggregated list
      let longest = 0;
      let run = 0;
      for (const d of preAggregatedDays) {
        if (d.totalScore > 0) {
          run += 1;
          if (run > longest) longest = run;
        } else {
          run = 0;
        }
      }
      let current = 0;
      for (let i = preAggregatedDays.length - 1; i >= 0; i--) {
        if (preAggregatedDays[i].totalScore > 0) current += 1;
        else if (preAggregatedDays[i].date === todayKey) continue;
        else break;
      }

      return {
        days: preAggregatedDays,
        currentStreak: current,
        longestStreak: longest,
        totalActiveDays,
        totalTasksCompleted: totalTasks,
        totalHabitsCompleted: totalHabits,
        totalChallengeReqsCompleted: totalCh,
        totalScore,
      };
    }

    return buildUnifiedContributionSummary({
      activities,
      habitLogs,
      challengeLogs,
      dailyEntries,
      challenges,
      startDate,
      endDate,
      todayKey,
      filter,
    });
  }, [
    preAggregatedDays,
    activities,
    habitLogs,
    challengeLogs,
    dailyEntries,
    challenges,
    startDate,
    endDate,
    todayKey,
    filter,
  ]);

  // Build GitHub-style week columns aligned by Sunday (0) .. Saturday (6)
  const { weeks, monthLabels } = React.useMemo(() => {
    const days = summary.days;
    if (days.length === 0) return { weeks: [], monthLabels: [] };

    const firstDow = parseDateKey(days[0].date).getDay();
    const cols: Array<Array<ContributionDay | null>> = [];
    let currentCol: Array<ContributionDay | null> = Array.from({ length: firstDow }, () => null);

    for (const day of days) {
      currentCol.push(day);
      if (currentCol.length === 7) {
        cols.push(currentCol);
        currentCol = [];
      }
    }
    if (currentCol.length > 0) {
      while (currentCol.length < 7) currentCol.push(null);
      cols.push(currentCol);
    }

    const labels: Array<{ colIndex: number; label: string }> = [];
    let prevMonth = -1;
    cols.forEach((col, colIndex) => {
      const firstReal = col.find((c) => c !== null);
      if (!firstReal) return;
      const m = Number(firstReal.date.slice(5, 7)) - 1;
      if (m !== prevMonth) {
        labels.push({ colIndex, label: monthLabel(m) });
        prevMonth = m;
      }
    });

    return { weeks: cols, monthLabels: labels };
  }, [summary.days]);

  return (
    <div className="space-y-4">
      {showStats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: "Current Streak", value: `${summary.currentStreak}d`, icon: Flame, color: "text-amber-400" },
            { label: "Longest Streak", value: `${summary.longestStreak}d`, icon: Trophy, color: "text-[#a78bfa]" },
            { label: "Active Days", value: String(summary.totalActiveDays), icon: CalendarCheck2, color: "text-[var(--success)]" },
            { label: "Habits Done", value: String(summary.totalHabitsCompleted), icon: Repeat, color: "text-emerald-400" },
            { label: "Challenge Reqs", value: String(summary.totalChallengeReqsCompleted), icon: Shield, color: "text-[#818cf8]" },
            { label: "Tasks Done", value: String(summary.totalTasksCompleted), icon: CheckSquare, color: "text-[var(--text-primary)]" },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3"
              >
                <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
                  <span className="truncate">{s.label}</span>
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", s.color)} />
                </div>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums">
                  {s.value}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {showFilters && !preAggregatedDays && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Category Filter */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1">
            {(
              [
                { id: "all", label: "All Activity" },
                { id: "habits", label: "Habits" },
                { id: "challenges", label: "Challenges" },
                { id: "tasks", label: "Tasks" },
              ] as Array<{ id: ContributionFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  filter === opt.id
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Range Preset */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1">
            {(
              [
                { id: "30", label: "30d" },
                { id: "90", label: "90d" },
                { id: "365", label: "12m" },
                { id: "year", label: String(selectedYear) },
                { id: "custom", label: "Custom" },
              ] as Array<{ id: RangePreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreset(opt.id)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-mono transition-colors cursor-pointer",
                  preset === opt.id
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {opt.label}
              </button>
            ))}
            {preset === "year" && (
              <div className="inline-flex items-center gap-0.5 pl-1 border-l border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y - 1)}
                  className="px-1.5 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Previous year"
                >
                  &lsaquo;
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y + 1)}
                  className="px-1.5 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Next year"
                >
                  &rsaquo;
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showFilters && !preAggregatedDays && preset === "custom" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
          <DatePicker
            value={customStart}
            onChange={setCustomStart}
            todayKey={todayKey}
            label="Start date"
          />
          <DatePicker
            value={customEnd}
            onChange={setCustomEnd}
            todayKey={todayKey}
            label="End date"
          />
        </div>
      )}

      {/* Heatmap Grid */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 overflow-x-auto">
        <div className="inline-block min-w-max">
          {/* Month labels */}
          <div className="flex pl-7 mb-1.5 text-[10px] font-mono text-[var(--text-tertiary)] relative h-4">
            {monthLabels.map((m, idx) => (
              <span
                key={`${m.label}-${idx}`}
                style={{ left: `${m.colIndex * 15}px` }}
                className="absolute"
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday labels */}
            <div className="flex flex-col justify-between py-[1px] text-[9px] font-mono text-[var(--text-tertiary)] pr-1 h-[102px]">
              <span>Sun</span>
              <span>Tue</span>
              <span>Thu</span>
              <span>Sat</span>
            </div>

            {/* Week columns */}
            <div className="flex gap-[3px]">
              {weeks.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-[3px]">
                  {col.map((cell, ri) =>
                    cell ? (
                      <Tooltip key={cell.date}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => !readOnly && setSelectedDay(cell)}
                            aria-label={`${cell.date}: score ${cell.totalScore}`}
                            className={cn(
                              "h-[12px] w-[12px] rounded-[3px] transition-transform",
                              HEAT_CLASSES[cell.level],
                              cell.date === todayKey && "ring-1 ring-[#a78bfa]",
                              !readOnly && "hover:scale-125 cursor-pointer"
                            )}
                          />
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-[11px] space-y-0.5">
                          <p className="font-semibold">{formatDisplayDate(cell.date)}</p>
                          <p className="text-[var(--text-secondary)] font-mono">
                            Score: {cell.totalScore} pts (Level {cell.level})
                          </p>
                          <p className="text-[var(--text-tertiary)]">
                            {cell.tasksCompleted} tasks · {cell.habitsCompleted} habits ·{" "}
                            {cell.challengeReqsCompleted} challenge reqs
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <div key={`empty-${ci}-${ri}`} className="h-[12px] w-[12px]" />
                    )
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Transparent legend */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[10px] text-[var(--text-tertiary)]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3 w-3 shrink-0" />
              Score: Tasks (&times;1) + Habits (&times;1) + Challenge Reqs (&times;1.5)
            </span>
            <div className="inline-flex items-center gap-1.5">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={cn("h-2.5 w-2.5 rounded-[2px]", HEAT_CLASSES[lvl])}
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>
      </div>

      {/* Day Summary Dialog */}
      <Dialog open={Boolean(selectedDay)} onOpenChange={(o) => !o && setSelectedDay(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {selectedDay ? formatDisplayDate(selectedDay.date) : ""}
            </DialogTitle>
            <DialogDescription>
              Daily execution score breakdown (no private notes shown).
            </DialogDescription>
          </DialogHeader>
          {selectedDay && (
            <div className="grid grid-cols-2 gap-2.5 font-mono text-sm">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <p className="text-[10px] uppercase text-[var(--text-tertiary)]">Total Score</p>
                <p className="text-lg font-semibold text-[#a78bfa]">{selectedDay.totalScore}</p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <p className="text-[10px] uppercase text-[var(--text-tertiary)]">Intensity</p>
                <p className="text-lg font-semibold">Level {selectedDay.level}</p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <p className="text-[10px] uppercase text-[var(--text-tertiary)]">Tasks</p>
                <p className="text-base font-semibold">{selectedDay.tasksCompleted}</p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <p className="text-[10px] uppercase text-[var(--text-tertiary)]">Habits</p>
                <p className="text-base font-semibold">{selectedDay.habitsCompleted}</p>
              </div>
              <div className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <p className="text-[10px] uppercase text-[var(--text-tertiary)]">Challenge Requirements</p>
                <p className="text-base font-semibold">{selectedDay.challengeReqsCompleted}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
