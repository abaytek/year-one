"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Flag,
  Target,
  Repeat,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { saveActivity } from "@/lib/services/daily.service";
import { isHabitDueOnDate } from "@/lib/services/habits.service";
import {
  addDaysToKey,
  cn,
  formatDisplayDate,
  getWeekDates,
  monthFullLabel,
  weekdayShortLabel,
} from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DatePicker } from "@/components/ui/date-picker";
import { formatTimeDisplay } from "@/lib/utils";
import { toast } from "sonner";

export default function CalendarPage() {
  const { user } = useAuth();
  const {
    settings,
    activities,
    goals,
    milestones,
    habits,
    habitLogs,
    todayKey,
    upsertActivityLocal,
  } = useData();

  const [view, setView] = React.useState<"month" | "week" | "day">("month");
  const [cursorDate, setCursorDate] = React.useState(todayKey);

  const viewYear = Number(cursorDate.slice(0, 4)) || new Date().getFullYear();
  const viewMonth = Math.max(Number(cursorDate.slice(5, 7)) - 1, 0);

  const stepPrev = () => {
    if (view === "day") setCursorDate(addDaysToKey(cursorDate, -1));
    else if (view === "week") setCursorDate(addDaysToKey(cursorDate, -7));
    else {
      const y = viewMonth === 0 ? viewYear - 1 : viewYear;
      const m = viewMonth === 0 ? 12 : viewMonth;
      setCursorDate(`${y}-${String(m).padStart(2, "0")}-01`);
    }
  };

  const stepNext = () => {
    if (view === "day") setCursorDate(addDaysToKey(cursorDate, 1));
    else if (view === "week") setCursorDate(addDaysToKey(cursorDate, 7));
    else {
      const y = viewMonth === 11 ? viewYear + 1 : viewYear;
      const m = viewMonth === 11 ? 1 : viewMonth + 2;
      setCursorDate(`${y}-${String(m).padStart(2, "0")}-01`);
    }
  };

  // Month grid aligned to user's weekStartDay
  const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const leading = (firstDow - settings.weekStartDay + 7) % 7;
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const monthCells: Array<string | null> = Array.from({ length: leading }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    monthCells.push(`${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  while (monthCells.length % 7 !== 0) monthCells.push(null);

  const weekdayLabels = Array.from({ length: 7 }, (_, i) =>
    weekdayShortLabel((settings.weekStartDay + i) % 7)
  );

  const weekDates = getWeekDates(cursorDate, settings.weekStartDay);

  const handleReschedule = async (activityId: string, nextDate: string) => {
    if (!user) return;
    const act = activities.find((a) => a.id === activityId);
    if (!act || act.date === nextDate) return;
    try {
      const updated = await saveActivity(user.uid, { ...act, date: nextDate });
      upsertActivityLocal(updated);
      toast.success(`Rescheduled to ${nextDate}`);
    } catch (err) {
      console.error("Failed rescheduling activity:", err);
      toast.error("Could not reschedule activity.");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <CalendarDays className="h-6 w-6 text-[#8B5CF6]" />
            <span className="text-gradient">Calendar</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Activities, goals, milestones, deadlines, and habits in Month, Week, or Day views.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
            <TabsList>
              <TabsTrigger value="month">Month</TabsTrigger>
              <TabsTrigger value="week">Week</TabsTrigger>
              <TabsTrigger value="day">Day</TabsTrigger>
            </TabsList>
          </Tabs>

          <Button variant="secondary" size="sm" onClick={() => setCursorDate(todayKey)}>
            Today
          </Button>

          <div className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
            <Button variant="ghost" size="icon-sm" onClick={stepPrev}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-3 text-xs font-medium min-w-[125px] text-center">
              {view === "day"
                ? formatDisplayDate(cursorDate, { month: "short", day: "numeric", year: "numeric" })
                : `${monthFullLabel(viewMonth)} ${viewYear}`}
            </span>
            <Button variant="ghost" size="icon-sm" onClick={stepNext}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* MONTH VIEW */}
      {view === "month" && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1"><Target className="h-3 w-3 text-amber-400" /> Goal deadline</span>
              <span className="inline-flex items-center gap-1"><Flag className="h-3 w-3 text-[var(--accent)]" /> Milestone</span>
              <span className="inline-flex items-center gap-1"><Repeat className="h-3 w-3 text-[var(--success)]" /> Habits due</span>
            </div>
          </CardHeader>
          <CardContent className="px-2.5 sm:px-6 pb-3 sm:pb-6">
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5 sm:mb-2 text-center text-[10px] sm:text-[11px] font-medium text-[var(--text-tertiary)]">
              {weekdayLabels.map((lbl) => (
                <div key={lbl}>
                  <span className="sm:hidden">{lbl.slice(0, 1)}</span>
                  <span className="hidden sm:inline">{lbl}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthCells.map((dk, idx) => {
                if (!dk) {
                  return <div key={idx} className="min-h-[56px] sm:min-h-[104px] rounded-lg sm:rounded-xl bg-[var(--bg-secondary)]/40" />;
                }
                const dayActs = activities.filter((a) => a.date === dk);
                const dayMs = milestones.filter((m) => m.dueDate === dk);
                const dayGoals = goals.filter((g) => g.deadline === dk && g.status === "active");
                const dueHabitCount = habits.filter((h) => isHabitDueOnDate(h, dk)).length;
                const isToday = dk === todayKey;

                return (
                  <Link
                    key={dk}
                    href={`/tracker?date=${dk}`}
                    className={cn(
                      "flex flex-col justify-between min-h-[56px] sm:min-h-[104px] rounded-lg sm:rounded-xl border p-1 sm:p-2 bg-[var(--bg-secondary)] hover:border-[var(--border-strong)] transition-colors",
                      isToday ? "border-[var(--accent)]" : "border-[var(--border-subtle)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-0.5">
                      <span className={cn("text-[11px] sm:text-xs font-mono font-medium", isToday && "text-[var(--accent)]")}>
                        {Number(dk.slice(8, 10))}
                      </span>
                      {dueHabitCount > 0 && (
                        <span className="hidden sm:inline text-[9px] font-mono text-[var(--success)]">{dueHabitCount}h</span>
                      )}
                    </div>
                    {/* Mobile compact dot indicators */}
                    <div className="flex sm:hidden flex-wrap items-center gap-0.5 pt-1">
                      {dayGoals.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
                      {dayMs.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
                      {dayActs.length > 0 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-secondary)]" />
                      )}
                      {dueHabitCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />}
                    </div>
                    {/* Desktop event pills */}
                    <div className="hidden sm:block space-y-1 my-1 overflow-hidden">
                      {dayGoals.slice(0, 1).map((g) => (
                        <div key={g.id} className="truncate rounded bg-amber-500/15 px-1 py-0.5 text-[9px] text-amber-400">
                          {g.name}
                        </div>
                      ))}
                      {dayMs.slice(0, 1).map((m) => (
                        <div key={m.id} className="truncate rounded bg-[var(--accent-soft)] px-1 py-0.5 text-[9px] text-[var(--accent)]">
                          {m.title}
                        </div>
                      ))}
                      {dayActs.slice(0, 2).map((a) => (
                        <div
                          key={a.id}
                          className={`truncate rounded px-1 py-0.5 text-[9px] ${
                            a.status === "completed"
                              ? "bg-[var(--success-soft)] text-[var(--success)]"
                              : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {a.title}
                        </div>
                      ))}
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                      {dayActs.length > 0
                        ? `${dayActs.filter((a) => a.status === "completed").length}/${dayActs.length}`
                        : ""}
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDates.map((dk) => {
            const dayActs = activities.filter((a) => a.date === dk);
            const dayMs = milestones.filter((m) => m.dueDate === dk);
            const dueHabits = habits.filter((h) => isHabitDueOnDate(h, dk));
            return (
              <Card key={dk} className={cn(dk === todayKey && "border-[var(--accent)]")}>
                <CardHeader className="p-3 pb-2">
                  <Link href={`/tracker?date=${dk}`} className="hover:text-[var(--accent)]">
                    <p className="text-[10px] uppercase text-[var(--text-tertiary)]">
                      {formatDisplayDate(dk, { weekday: "short" })}
                    </p>
                    <p className="text-base font-semibold font-mono">{dk.slice(8, 10)}</p>
                  </Link>
                </CardHeader>
                <CardContent className="p-3 pt-1 space-y-1.5 text-[11px]">
                  {dayMs.map((m) => (
                    <div key={m.id} className="rounded bg-[var(--accent-soft)] px-2 py-1 text-[var(--accent)] truncate">
                      {m.title}
                    </div>
                  ))}
                  {dayActs.map((a) => (
                    <div key={a.id} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1 truncate">
                      {a.title}
                    </div>
                  ))}
                  {dueHabits.length > 0 && (
                    <p className="text-[10px] text-[var(--success)] pt-1">
                      {dueHabits.length} habit{dueHabits.length === 1 ? "" : "s"} due
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* DAY VIEW with accessible rescheduling */}
      {view === "day" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>{formatDisplayDate(cursorDate)}</CardTitle>
              <CardDescription>Use the date input next to any activity to reschedule accessibly.</CardDescription>
            </div>
            <Button asChild size="sm">
              <Link href={`/tracker?date=${cursorDate}`}>
                Open Tracker <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {activities.filter((a) => a.date === cursorDate).length === 0 ? (
              <p className="text-xs text-[var(--text-tertiary)] py-6 text-center">
                No activities scheduled for this date.
              </p>
            ) : (
              <ul className="space-y-2">
                {activities
                  .filter((a) => a.date === cursorDate)
                  .map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant={a.status === "completed" ? "success" : "secondary"}>
                          {a.status.replace("_", " ")}
                        </Badge>
                        <span className="font-medium">{a.title}</span>
                        {a.scheduledTime && (
                          <span className="font-mono text-[11px] text-[var(--text-tertiary)]">
                            {formatTimeDisplay(a.scheduledTime, settings.timeFormat ?? "12h")}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 text-xs text-[var(--text-secondary)] w-full sm:w-auto pt-1 sm:pt-0">
                        <span className="shrink-0 text-[11px] sm:text-xs font-medium text-[var(--text-secondary)]">
                          Move to:
                        </span>
                        <div className="w-full sm:w-[210px] min-w-0">
                          <DatePicker
                            value={a.date}
                            onChange={(nextDate) => nextDate && void handleReschedule(a.id, nextDate)}
                            todayKey={todayKey}
                            dateFormat={settings.dateFormat}
                            weekStartDay={settings.weekStartDay}
                            size="md"
                            align="end"
                            label={`Reschedule ${a.title}`}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
              </ul>
            )}

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Habits scheduled
              </p>
              <div className="flex flex-wrap gap-2">
                {habits
                  .filter((h) => isHabitDueOnDate(h, cursorDate))
                  .map((h) => {
                    const done = habitLogs.some(
                      (l) => l.habitId === h.id && l.date === cursorDate && l.completed
                    );
                    return (
                      <Badge key={h.id} variant={done ? "success" : "secondary"}>
                        {h.name} {done ? "✓" : ""}
                      </Badge>
                    );
                  })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}
