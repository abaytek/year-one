"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Repeat,
  Plus,
  Check,
  Flame,
  Trophy,
  Pencil,
  Trash2,
  Archive,
  RotateCcw,
  LayoutGrid,
  Compass,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  computeHabitStats,
  deleteHabit,
  isHabitDueOnDate,
  saveHabit,
  toggleHabitLog,
} from "@/lib/services/habits.service";
import {
  computeChallengeStats,
  syncHabitToggleToLinkedChallenges,
} from "@/lib/services/challenges.service";
import { ChallengeIcon } from "@/components/challenges/challenge-icon";
import { ChallengesHub } from "@/components/challenges/challenges-hub";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PALETTE_SWATCHES } from "@/lib/constants";
import type { Habit, HabitFrequency } from "@/lib/types";
import {
  addDaysToKey,
  formatDateWithPreference,
  monthLabel,
  weekdayShortLabel,
} from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import {
  ColorSelector,
  FormDisclosure,
  FormField,
  FrequencySelector,
  InlineExampleChips,
} from "@/components/ui/form-kit";
import { toast } from "sonner";

const HABIT_EXAMPLES = [
  "Read for 20 minutes",
  "Morning walk",
  "Drink water",
  "Study 30 minutes",
];

export default function HabitsPage() {
  const { user } = useAuth();
  const {
    habits,
    habitLogs,
    challenges,
    challengeLogs,
    goals,
    categories,
    settings,
    todayKey,
    refreshHabits,
    upsertHabitLogLocal,
    upsertChallengeLogLocal,
  } = useData();

  const [section, setSection] = React.useState<"overview" | "habits" | "challenges">(
    "habits"
  );
  const [showArchived, setShowArchived] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Habit | null>(null);

  // Form
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [goalId, setGoalId] = React.useState("none");
  const [categoryId, setCategoryId] = React.useState("none");
  const [color, setColor] = React.useState(PALETTE_SWATCHES[1]);
  const [frequency, setFrequency] = React.useState<HabitFrequency>("daily");
  const [weekdays, setWeekdays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = React.useState("3");
  const [intervalDays, setIntervalDays] = React.useState("2");
  const [targetPerDay, setTargetPerDay] = React.useState("1");
  const [unit, setUnit] = React.useState("");
  const [reminderTime, setReminderTime] = React.useState("");
  const [startDate, setStartDate] = React.useState(todayKey);
  const [endDate, setEndDate] = React.useState("");
  const [habitError, setHabitError] = React.useState("");
  const [savingHabit, setSavingHabit] = React.useState(false);

  const visibleHabits = React.useMemo(
    () => habits.filter((h) => (showArchived ? h.archived : !h.archived)),
    [habits, showArchived]
  );

  const last14Days = React.useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDaysToKey(todayKey, -(13 - i))),
    [todayKey]
  );

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setGoalId("none");
    setCategoryId("none");
    setColor(PALETTE_SWATCHES[1]);
    setFrequency("daily");
    setWeekdays([1, 2, 3, 4, 5]);
    setWeeklyTarget("3");
    setIntervalDays("2");
    setTargetPerDay("1");
    setUnit("");
    setReminderTime("");
    setStartDate(todayKey);
    setEndDate("");
    setHabitError("");
    setDialogOpen(true);
  };

  const openEdit = (h: Habit) => {
    setEditing(h);
    setName(h.name);
    setDescription(h.description || "");
    setGoalId(h.goalId || "none");
    setCategoryId(h.categoryId || "none");
    setColor(h.color);
    setFrequency(h.frequency);
    setWeekdays(h.weekdays ?? [1, 2, 3, 4, 5]);
    setWeeklyTarget(String(h.weeklyTarget || 3));
    setIntervalDays(String(h.intervalDays || 2));
    setTargetPerDay(String(h.targetPerDay || 1));
    setUnit(h.unit || "");
    setReminderTime(h.reminderTime || "");
    setStartDate(h.startDate);
    setEndDate(h.endDate || "");
    setHabitError("");
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) {
      setHabitError("Please enter a name for your habit.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setHabitError("End date cannot be earlier than start date.");
      return;
    }
    setHabitError("");
    setSavingHabit(true);
    try {
      await saveHabit(user.uid, {
        id: editing?.id,
        createdAt: editing?.createdAt,
        name,
        description,
        goalId: goalId === "none" ? "" : goalId,
        categoryId: categoryId === "none" ? "" : categoryId,
        color,
        frequency,
        weekdays,
        weeklyTarget: Number(weeklyTarget) || 3,
        intervalDays: Number(intervalDays) || 2,
        targetPerDay: Number(targetPerDay) || 1,
        unit,
        reminderTime,
        startDate,
        endDate,
        archived: editing?.archived ?? false,
      });
      await refreshHabits();
      setDialogOpen(false);
      toast.success(editing ? "Habit updated" : "Habit created — you're off to a great start.");
    } catch (err) {
      console.error("Failed saving habit:", err);
      toast.error("Could not save habit. Your details are still here — please try again.");
    } finally {
      setSavingHabit(false);
    }
  };

  const handleToggleDay = async (habitId: string, date: string) => {
    if (!user) return;
    try {
      const existing = habitLogs.find((l) => l.habitId === habitId && l.date === date);
      const nextDone = !existing?.completed;
      const saved = await toggleHabitLog(
        user.uid,
        habitId,
        date,
        nextDone,
        nextDone ? 1 : 0,
        existing?.createdAt
      );
      upsertHabitLogLocal(saved);

      // Intelligently sync into any active challenge requirement linked to this habit
      const syncedLogs = await syncHabitToggleToLinkedChallenges(
        user.uid,
        habitId,
        date,
        nextDone,
        challenges,
        challengeLogs
      );
      for (const sl of syncedLogs) upsertChallengeLogLocal(sl);
    } catch (err) {
      console.error("Failed toggling habit log:", err);
      toast.error("Could not update habit completion.");
    }
  };

  const toggleWeekday = (dow: number) => {
    setWeekdays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow].sort()
    );
  };

  const activeHabits = React.useMemo(
    () => habits.filter((h) => !h.archived),
    [habits]
  );
  const activeChallenges = React.useMemo(
    () => challenges.filter((c) => c.status === "active"),
    [challenges]
  );
  const habitsDueToday = React.useMemo(
    () => activeHabits.filter((h) => isHabitDueOnDate(h, todayKey)),
    [activeHabits, todayKey]
  );
  const habitsDoneToday = React.useMemo(
    () =>
      habitsDueToday.filter((h) =>
        habitLogs.some((l) => l.habitId === h.id && l.date === todayKey && l.completed)
      ).length,
    [habitLogs, habitsDueToday, todayKey]
  );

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
            <Repeat className="h-6 w-6 text-[#8B5CF6]" />
            <span className="text-gradient">Habit Tracker</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Build simple daily routines, join challenges, and keep your days in a row going.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {section === "habits" && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowArchived((v) => !v)}
              >
                {showArchived ? "Show Active" : "Show Archived"}
              </Button>
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                New Habit
              </Button>
            </>
          )}
          {section === "overview" && (
            <Button size="sm" onClick={() => setSection("challenges")}>
              <Compass className="h-3.5 w-3.5" />
              Explore Challenges
            </Button>
          )}
        </div>
      </div>

      {/* Clear 3-section Habit Tracker navigation */}
      <Tabs
        value={section}
        onValueChange={(v) => setSection(v as "overview" | "habits" | "challenges")}
      >
        <TabsList>
          <TabsTrigger value="overview" className="gap-1.5">
            <LayoutGrid className="h-3.5 w-3.5" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="habits" className="gap-1.5">
            <Repeat className="h-3.5 w-3.5" />
            My Habits
            {activeHabits.length > 0 && (
              <span className="ml-0.5 font-mono text-[10px] opacity-70">
                {activeHabits.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="challenges" className="gap-1.5">
            <Trophy className="h-3.5 w-3.5" />
            Challenges
            {activeChallenges.length > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-soft)] px-1 font-mono text-[10px] text-[var(--accent)]">
                {activeChallenges.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* OVERVIEW SECTION */}
      {section === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="card-gradient-blue gradient-border p-4 space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
                Habits Today
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums">
                {habitsDoneToday}/{habitsDueToday.length}
              </p>
              <Progress
                value={
                  habitsDueToday.length > 0
                    ? Math.round((habitsDoneToday / habitsDueToday.length) * 100)
                    : 0
                }
                className="h-1.5 mt-2"
              />
            </Card>
            <Card className="card-gradient-brand p-4 space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
                Active Challenges
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums">
                {activeChallenges.length}
              </p>
              <button
                type="button"
                onClick={() => setSection("challenges")}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer pt-1"
              >
                Open challenges <ArrowRight className="h-3 w-3" />
              </button>
            </Card>
            <Card className="card-gradient-success p-4 space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
                Completed Challenges
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums">
                {challenges.filter((c) => c.status === "completed").length}
              </p>
              <p className="text-[11px] text-[var(--text-tertiary)] pt-1">
                Tracked separately from daily habits
              </p>
            </Card>
          </div>

          {/* Quick summary of active challenges */}
          {activeChallenges.length > 0 && (
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm">Active Challenges</CardTitle>
                  <CardDescription>Jump right back into today&apos;s requirements.</CardDescription>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setSection("challenges")}>
                  View all
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeChallenges.map((ch) => {
                  const st = computeChallengeStats(ch, challengeLogs, todayKey);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSection("challenges")}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-left hover:border-[var(--accent)]/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${ch.color}22`, color: ch.color }}
                        >
                          <ChallengeIcon name={ch.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{ch.name}</p>
                          <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                            Day {st.currentDayNumber}/{ch.durationDays} · {st.currentStreak}d streak
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                        {st.overallProgressPercent}%
                      </span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Quick today habits */}
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm">Today&apos;s Habits</CardTitle>
                <CardDescription>Toggle completion — linked challenge rules sync automatically.</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setSection("habits")}>
                Manage
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {habitsDueToday.length === 0 ? (
                <p className="text-xs text-[var(--text-tertiary)] py-6 text-center">
                  No habits scheduled for today.
                </p>
              ) : (
                habitsDueToday.map((habit) => {
                  const done = habitLogs.some(
                    (l) => l.habitId === habit.id && l.date === todayKey && l.completed
                  );
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => void handleToggleDay(habit.id, todayKey)}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-medium">
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-md border"
                          style={
                            done
                              ? { backgroundColor: habit.color, borderColor: habit.color, color: "#fff" }
                              : undefined
                          }
                        >
                          {done && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className={done ? "line-through text-[var(--text-tertiary)]" : ""}>
                          {habit.name}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                        {done ? "Done" : "Tap"}
                      </span>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* CHALLENGES SECTION */}
      {section === "challenges" && <ChallengesHub />}

      {/* MY HABITS SECTION */}
      {section === "habits" && (visibleHabits.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title={showArchived ? "No archived habits" : "No habits yet"}
          description="Your daily habits will appear here. Start with one small thing you want to do consistently."
          action={
            !showArchived ? (
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                Add Your First Habit
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleHabits.map((habit) => {
            const stats = computeHabitStats(habit, habitLogs, todayKey);
            const cat = categories.find((c) => c.id === habit.categoryId);
            return (
              <Card key={habit.id}>
                <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: habit.color }}
                      />
                      <CardTitle className="text-base">{habit.name}</CardTitle>
                      <Badge variant="outline" className="capitalize">
                        {habit.frequency.replace("_", " ")}
                      </Badge>
                      {cat && <Badge variant="secondary">{cat.name}</Badge>}
                    </div>
                    {habit.description && (
                      <CardDescription>{habit.description}</CardDescription>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[var(--success)]">
                        <Flame className="h-3.5 w-3.5" />
                        {stats.currentStreak}d
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                        <Trophy className="h-3.5 w-3.5" />
                        {stats.longestStreak}d
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(habit)}
                        aria-label={`Edit "${habit.name}"`}
                        title="Edit habit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={habit.archived ? `Restore "${habit.name}"` : `Archive "${habit.name}"`}
                        title={habit.archived ? "Restore" : "Archive"}
                        onClick={async () => {
                          if (!user) return;
                          try {
                            await saveHabit(user.uid, { ...habit, archived: !habit.archived });
                            await refreshHabits();
                            toast.success(habit.archived ? "Habit restored" : "Habit archived");
                          } catch (err) {
                            console.error("Failed archiving habit:", err);
                            toast.error("Could not update habit.");
                          }
                        }}
                      >
                        {habit.archived ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-red-400/70 hover:text-red-400"
                        aria-label={`Delete "${habit.name}"`}
                        title="Delete habit"
                        onClick={async () => {
                          if (!user) return;
                          try {
                            await deleteHabit(user.uid, habit.id);
                            await refreshHabits();
                            toast.success("Habit deleted");
                          } catch (err) {
                            console.error("Failed deleting habit:", err);
                            toast.error("Could not delete habit.");
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* 14-day toggle strip with clear month headers across month/year boundaries */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-tertiary)] font-mono">
                      <span>
                        Started {formatDateWithPreference(habit.startDate, settings.dateFormat)}
                        {" · "}
                        {habit.endDate
                          ? `Ends ${formatDateWithPreference(habit.endDate, settings.dateFormat)}`
                          : "Ongoing"}
                      </span>
                      <span>
                        {monthLabel(Number(last14Days[0].slice(5, 7)) - 1)}{" "}
                        {last14Days[0].slice(0, 4)}
                        {last14Days[0].slice(0, 7) !== last14Days[13].slice(0, 7)
                          ? ` – ${monthLabel(Number(last14Days[13].slice(5, 7)) - 1)} ${last14Days[13].slice(0, 4)}`
                          : ""}
                      </span>
                    </div>
                    <div className="overflow-x-auto pb-1">
                      <div className="flex gap-1.5 min-w-max">
                        {last14Days.map((d, idx) => {
                          const done = stats.doneSet.has(d);
                          const isToday = d === todayKey;
                          const mIdx = Number(d.slice(5, 7)) - 1;
                          const showMonth =
                            idx === 0 || d.slice(5, 7) !== last14Days[idx - 1].slice(5, 7);
                          const isBeforeStart = d < habit.startDate;
                          const isAfterEnd = Boolean(habit.endDate && d > habit.endDate);
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() => void handleToggleDay(habit.id, d)}
                              title={formatDateWithPreference(d, settings.dateFormat)}
                              className={`flex flex-col items-center justify-center w-10 h-14 rounded-lg border text-[10px] font-mono transition-colors cursor-pointer ${
                                done
                                  ? "border-transparent text-white"
                                  : isToday
                                    ? "border-[var(--accent)] bg-[var(--bg-secondary)] text-[var(--text-primary)] ring-1 ring-[var(--accent)]/30"
                                    : isBeforeStart || isAfterEnd
                                      ? "border-[var(--border-subtle)]/60 bg-[var(--bg-secondary)]/45 text-[var(--text-tertiary)]/60 hover:border-[var(--border-strong)]"
                                      : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                              }`}
                              style={done ? { backgroundColor: habit.color } : undefined}
                            >
                              <span className="text-[8px] uppercase leading-none opacity-75 h-2.5">
                                {showMonth ? monthLabel(mIdx) : ""}
                              </span>
                              <span className="font-semibold leading-tight mt-0.5">
                                {Number(d.slice(8, 10))}
                              </span>
                              <span className="mt-0.5">
                                {done ? <Check className="h-3 w-3" /> : "·"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 30-day rate */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">Last 30 days completed</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {stats.completionRate}% · {stats.totalCompletions} total
                      </span>
                    </div>
                    <Progress value={stats.completionRate} indicatorColor={habit.color} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ))}

      {/* Create/Edit Habit Dialog — visual frequency & progressive disclosure */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Habit" : "What habit do you want to build?"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update how often you do it, reminders, or linked goal."
                : "Start small with a routine you can keep going every week."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <FormField label="Habit name" htmlFor="h-name" required error={habitError}>
              <Input
                id="h-name"
                placeholder="e.g. Read for 20 minutes"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (habitError) setHabitError("");
                }}
                aria-invalid={Boolean(habitError)}
                required
              />
              {!editing && !name && (
                <InlineExampleChips examples={HABIT_EXAMPLES} onSelect={setName} />
              )}
            </FormField>

            <FormField label="How often?">
              <FrequencySelector value={frequency} onChange={setFrequency} />
            </FormField>

            {frequency === "weekdays" && (
              <FormField label="Pick days">
                <div className="flex flex-wrap gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6].map((dow) => (
                    <button
                      key={dow}
                      type="button"
                      onClick={() => toggleWeekday(dow)}
                      aria-pressed={weekdays.includes(dow)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                        weekdays.includes(dow)
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {weekdayShortLabel(dow)}
                    </button>
                  ))}
                </div>
              </FormField>
            )}

            {frequency === "weekly" && (
              <FormField label="Times per week" htmlFor="h-wt">
                <Input id="h-wt" type="number" min="1" max="7" value={weeklyTarget} onChange={(e) => setWeeklyTarget(e.target.value)} />
              </FormField>
            )}

            {frequency === "custom_interval" && (
              <FormField label="Repeat every (days)" htmlFor="h-int">
                <Input id="h-int" type="number" min="1" max="60" value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} />
              </FormField>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Start date" htmlFor="h-sd">
                <DatePicker
                  id="h-sd"
                  value={startDate}
                  onChange={setStartDate}
                  todayKey={todayKey}
                  dateFormat={settings.dateFormat}
                  weekStartDay={settings.weekStartDay}
                  maxDate={endDate || undefined}
                  label="Habit start date"
                />
              </FormField>
              <FormField label="End date" htmlFor="h-ed" optional>
                <DatePicker
                  id="h-ed"
                  value={endDate}
                  onChange={setEndDate}
                  todayKey={todayKey}
                  dateFormat={settings.dateFormat}
                  weekStartDay={settings.weekStartDay}
                  minDate={startDate || undefined}
                  clearable
                  placeholder="Ongoing"
                  label="Habit end date"
                />
              </FormField>
            </div>

            <FormDisclosure
              label="Reminder & extra details"
              summary={
                reminderTime
                  ? `Reminder set · more options`
                  : "Optional — reminder, goal link, target & color"
              }
              defaultOpen={Boolean(editing)}
            >
              <FormField
                label="Reminder time"
                htmlFor="h-rem"
                optional
                hint="Leave blank if you don't want a reminder."
              >
                <TimePicker
                  id="h-rem"
                  value={reminderTime}
                  onChange={setReminderTime}
                  timeFormat={settings.timeFormat ?? "12h"}
                  timezone={settings.timezone}
                  placeholder="No reminder"
                  clearable
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Link to a goal" optional>
                  <Select value={goalId} onValueChange={setGoalId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {goals.map((g) => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Category" optional>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Goal per day" htmlFor="h-tpd">
                  <Input id="h-tpd" type="number" min="1" value={targetPerDay} onChange={(e) => setTargetPerDay(e.target.value)} />
                </FormField>
                <FormField label="Unit" htmlFor="h-unit" optional>
                  <Input id="h-unit" placeholder="e.g. pages, minutes" value={unit} onChange={(e) => setUnit(e.target.value)} />
                </FormField>
              </div>

              <FormField label="Note" htmlFor="h-desc" optional>
                <Textarea id="h-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
              </FormField>

              <FormField label="Color">
                <ColorSelector swatches={PALETTE_SWATCHES} value={color} onChange={setColor} />
              </FormField>
            </FormDisclosure>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)} disabled={savingHabit}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingHabit}>
                {savingHabit ? "Saving..." : editing ? "Save changes" : "Create habit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
