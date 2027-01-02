"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  Target,
  Plus,
  ArrowUpRight,
  Check,
  Flag,
  Repeat,
  Flame,
  Calendar,
  CheckCircle2,
  Trophy,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { ActivityHeatmap } from "@/components/heatmap/activity-heatmap";
import { ChallengeIcon } from "@/components/challenges/challenge-icon";
import { calculateGoalProgress } from "@/lib/services/goals.service";
import {
  computeStreaksWithRestDays,
  isScheduledRestDay,
  saveActivity,
} from "@/lib/services/daily.service";
import { computeChallengeStats } from "@/lib/services/challenges.service";
import { isHabitDueOnDate, toggleHabitLog } from "@/lib/services/habits.service";
import { buildDailyTrendSeries } from "@/lib/services/analytics.service";
import { trackEvent } from "@/lib/analytics/events";
import {
  addDaysToKey,
  formatDateWithPreference,
  formatShortDate,
  formatTimeDisplay,
  getAllDatesInYear,
  getGreeting,
  getYearStats,
  parseDateKey,
} from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AnimatedNumber,
  CircularProgress,
} from "@/components/ui/motion-primitives";
import { toast } from "sonner";

const WeeklyPerformanceChart = dynamic(
  () => import("@/components/overview/overview-charts").then((m) => m.WeeklyPerformanceChart),
  { ssr: false, loading: () => <Skeleton className="h-52 w-full rounded-xl" /> }
);

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const {
    settings,
    categories,
    goals,
    milestones,
    activities,
    dailyEntries,
    habits,
    habitLogs,
    challenges,
    challengeLogs,
    todayKey,
    activeYear,
    setActiveYear,
    loadingData,
    upsertActivityLocal,
    upsertHabitLogLocal,
  } = useData();

  const [recoveryDismissed, setRecoveryDismissed] = React.useState(false);
  const [checklistDismissed, setChecklistDismissed] = React.useState(true);

  React.useEffect(() => {
    window.queueMicrotask(() => {
      try {
        setChecklistDismissed(
          window.localStorage.getItem("yo_user_checklist_dismissed") === "1"
        );
      } catch {
        setChecklistDismissed(false);
      }
    });
  }, []);

  const dismissChecklist = () => {
    setChecklistDismissed(true);
    try {
      window.localStorage.setItem("yo_user_checklist_dismissed", "1");
    } catch {
      // Ignore storage errors
    }
    trackEvent("checklist_dismissed");
  };

  const yearStats = React.useMemo(() => getYearStats(todayKey), [todayKey]);
  const greeting = React.useMemo(() => getGreeting(settings.timezone), [settings.timezone]);

  const activeGoals = React.useMemo(
    () => goals.filter((g) => g.status === "active"),
    [goals]
  );

  const overallProgress = React.useMemo(() => {
    const tracked = goals.filter((g) => g.status === "active" || g.status === "completed");
    if (!tracked.length) return 0;
    return Math.round(
      tracked.reduce((s, g) => s + calculateGoalProgress(g, milestones), 0) / tracked.length
    );
  }, [goals, milestones]);

  const todayActivities = React.useMemo(() => {
    const rank = { high: 0, medium: 1, low: 2 } as const;
    return activities
      .filter((a) => a.date === todayKey)
      .sort((a, b) => {
        if (a.status === "completed" && b.status !== "completed") return 1;
        if (a.status !== "completed" && b.status === "completed") return -1;
        return rank[a.priority] - rank[b.priority];
      });
  }, [activities, todayKey]);
  const todayCompleted = todayActivities.filter((a) => a.status === "completed").length;
  const todayPct = todayActivities.length
    ? Math.round((todayCompleted / todayActivities.length) * 100)
    : 0;

  const activeChallenges = React.useMemo(
    () => challenges.filter((c) => c.status === "active"),
    [challenges]
  );

  // Supportive comeback detector: only triggers when user has REAL prior activity
  // AND missed 2+ non-rest days before today.
  const daysSinceLastActive = React.useMemo(() => {
    const pastDates: string[] = [];
    for (const a of activities) {
      if (a.status === "completed" && a.date < todayKey) pastDates.push(a.date);
    }
    for (const l of habitLogs) {
      if (l.completed && l.date < todayKey) pastDates.push(l.date);
    }
    const doneToday =
      todayCompleted > 0 ||
      habitLogs.some((l) => l.date === todayKey && l.completed);
    if (doneToday || pastDates.length === 0) return 0;

    pastDates.sort();
    const lastKey = pastDates[pastDates.length - 1];
    const entryMap = new Map(dailyEntries.map((e) => [e.date, e]));
    let missed = 0;
    let cursor = addDaysToKey(todayKey, -1);
    let safety = 0;
    while (cursor > lastKey && safety < 60) {
      const rest = isScheduledRestDay(
        cursor,
        settings.restDays,
        settings.restWeekdays,
        entryMap.get(cursor)?.isRestDay
      );
      if (!rest) missed += 1;
      cursor = addDaysToKey(cursor, -1);
      safety += 1;
    }
    if (missed === 0) {
      const rawDiff = Math.floor(
        (parseDateKey(todayKey).getTime() - parseDateKey(lastKey).getTime()) / 86_400_000
      );
      return rawDiff > 2 ? rawDiff - 1 : 0;
    }
    return missed;
  }, [activities, habitLogs, dailyEntries, settings.restDays, settings.restWeekdays, todayKey, todayCompleted]);

  const totalCompletedAllTime = React.useMemo(
    () =>
      activities.filter((a) => a.status === "completed").length +
      habitLogs.filter((l) => l.completed).length,
    [activities, habitLogs]
  );

  const checklistSteps = React.useMemo(
    () => [
      { id: "goal", label: "Create your first goal", done: goals.length > 0, href: "/goals" },
      { id: "habit", label: "Add your first habit", done: habits.length > 0, href: "/habits" },
      { id: "task", label: "Plan a task for today", done: todayActivities.length > 0, href: `/tracker?date=${todayKey}` },
      { id: "challenge", label: "Explore a challenge", done: challenges.length > 0, href: "/habits" },
      { id: "progress", label: "Check your progress", done: totalCompletedAllTime > 0, href: "/analytics" },
    ],
    [goals.length, habits.length, todayActivities.length, challenges.length, todayKey, totalCompletedAllTime]
  );
  const checklistDoneCount = checklistSteps.filter((s) => s.done).length;
  const showChecklist = !loadingData && !checklistDismissed && checklistDoneCount < checklistSteps.length;

  const streakStats = React.useMemo(() => {
    const activeDates = new Set<string>();
    for (const a of activities) if (a.status === "completed") activeDates.add(a.date);
    for (const l of habitLogs) if (l.completed) activeDates.add(l.date);
    const entryMap = new Map(dailyEntries.map((e) => [e.date, e]));
    return computeStreaksWithRestDays(
      activeDates,
      (d) =>
        isScheduledRestDay(d, settings.restDays, settings.restWeekdays, entryMap.get(d)?.isRestDay),
      todayKey,
      getAllDatesInYear(activeYear),
      totalCompletedAllTime
    );
  }, [activities, habitLogs, dailyEntries, settings.restDays, settings.restWeekdays, todayKey, activeYear, totalCompletedAllTime]);

  const dueHabits = React.useMemo(
    () => habits.filter((h) => isHabitDueOnDate(h, todayKey)),
    [habits, todayKey]
  );

  const weeklySeries = React.useMemo(
    () => buildDailyTrendSeries(activities, habitLogs, todayKey, 7),
    [activities, habitLogs, todayKey]
  );

  const weeklyConsistency = React.useMemo(() => {
    const activeInWeek = weeklySeries.filter((d) => d.completed > 0).length;
    return Math.round((activeInWeek / 7) * 100);
  }, [weeklySeries]);

  const recentAchievements = React.useMemo(() => {
    const doneActs = activities
      .filter((a) => a.status === "completed")
      .sort((a, b) => (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt))
      .slice(0, 4)
      .map((a) => ({ id: a.id, title: a.title, date: a.date, kind: "Activity" }));
    const doneMs = milestones
      .filter((m) => m.completed)
      .sort((a, b) => (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt))
      .slice(0, 3)
      .map((m) => ({ id: m.id, title: m.title, date: m.dueDate, kind: "Milestone" }));
    return [...doneMs, ...doneActs].slice(0, 5);
  }, [activities, milestones]);

  const upcomingMilestones = React.useMemo(
    () =>
      milestones
        .filter((m) => !m.completed)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [milestones]
  );

  const isWidgetEnabled = (id: string) => {
    const found = settings.widgets.find((w) => w.id === id);
    return found ? found.enabled : true;
  };
  const widgetOrder = (id: string) => {
    const found = settings.widgets.find((w) => w.id === id);
    return found ? found.order : 99;
  };

  const handleToggleActivity = async (activity: (typeof activities)[number]) => {
    if (!user) return;
    try {
      const prevStatus = activity.status;
      const nextStatus = prevStatus === "completed" ? "not_started" : "completed";
      const updated = await saveActivity(user.uid, { ...activity, status: nextStatus });
      upsertActivityLocal(updated);
      if (nextStatus === "completed") {
        trackEvent("task_completed", { source: "dashboard" });
      }
      toast.success(nextStatus === "completed" ? "Task completed" : "Marked to do", {
        action: {
          label: "Undo",
          onClick: () => {
            void saveActivity(user.uid, { ...updated, status: prevStatus }).then(
              (reverted) => upsertActivityLocal(reverted),
              () => {}
            );
          },
        },
      });
    } catch (err) {
      console.error("Failed toggling activity:", err);
      toast.error("Could not update task.");
    }
  };

  const handleToggleHabit = async (habitId: string) => {
    if (!user) return;
    try {
      const existing = habitLogs.find((l) => l.habitId === habitId && l.date === todayKey);
      const nextDone = !existing?.completed;
      const log = await toggleHabitLog(
        user.uid,
        habitId,
        todayKey,
        nextDone,
        nextDone ? 1 : 0,
        existing?.createdAt
      );
      upsertHabitLogLocal(log);
      if (nextDone) {
        trackEvent("habit_completed", { source: "dashboard" });
        toast.success("Habit completed");
      }
    } catch (err) {
      console.error("Failed toggling habit:", err);
      toast.error("Could not update habit.");
    }
  };

  const hasAnyData = goals.length > 0 || activities.length > 0 || habits.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="space-y-6"
    >
      {/* Welcome Section */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Calendar className="h-3.5 w-3.5 text-[#8B5CF6]" />
            <span>{formatDateWithPreference(todayKey, settings.dateFormat)}</span>
            <span className="text-[var(--border-strong)]">·</span>
            <span className="font-mono text-[var(--text-primary)] tabular-nums">
              Day {yearStats.dayOfYear} of {yearStats.totalDays}
            </span>
          </div>
          <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-gradient">
            {greeting}, {profile?.displayName?.split(" ")[0] || "there"}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-xl">
            {settings.tagline}
          </p>
        </div>

        <Button asChild size="default" className="w-full sm:w-auto">
          <Link href={`/tracker?date=${todayKey}`}>
            <Plus className="h-4 w-4" />
            Plan Today
          </Link>
        </Button>
      </div>

      {/* Supportive Recovery Banner (only after real 2+ missed days) */}
      {!loadingData && !recoveryDismissed && daysSinceLastActive >= 2 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/55 px-4 py-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Welcome back. Let&apos;s take one small step today.
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                You haven&apos;t lost your progress. One finished habit or task is a great way to restart.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
            <Button
              asChild
              size="sm"
              onClick={() => trackEvent("recovery_banner_action")}
            >
              <Link href={`/tracker?date=${todayKey}`}>Start with one task</Link>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss welcome back message"
              onClick={() => setRecoveryDismissed(true)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Optional Getting-Started Checklist */}
      {showChecklist && hasAnyData && (
        <Card className="border-[var(--accent)]/25">
          <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                Quick Setup ({checklistDoneCount}/{checklistSteps.length})
              </CardTitle>
              <CardDescription>
                Optional steps to get the most out of your first week.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss quick setup checklist"
              onClick={dismissChecklist}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {checklistSteps.map((step) => (
              <Link
                key={step.id}
                href={step.href}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                  step.done
                    ? "border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    step.done
                      ? "border-[var(--success)] bg-[var(--success)] text-white"
                      : "border-[var(--border-strong)]"
                  }`}
                >
                  {step.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>
                <span className={`truncate font-medium ${step.done ? "line-through opacity-80" : ""}`}>
                  {step.label}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {/* 4 Overview Gradient Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="card-gradient-brand gradient-border overflow-hidden hover:-translate-y-0.5 transition-transform duration-200">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-[var(--text-secondary)]">Overall Progress</p>
              <p className="text-3xl font-semibold text-gradient">
                <AnimatedNumber value={overallProgress} suffix="%" />
              </p>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                Across {activeGoals.length} active goal{activeGoals.length === 1 ? "" : "s"}
              </p>
            </div>
            <CircularProgress
              value={overallProgress}
              size={68}
              strokeWidth={6}
              id="overview-progress-ring"
            />
          </CardContent>
        </Card>

        <Card className="card-gradient-blue hover:-translate-y-0.5 transition-transform duration-200">
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--text-secondary)]">Active Goals</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4748CF]/18 text-[#a78bfa]">
                <Target className="h-4 w-4" />
              </div>
            </div>
            <p className="text-3xl font-semibold">
              <AnimatedNumber value={activeGoals.length} />
            </p>
            <p className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
              {goals.filter((g) => g.status === "completed").length} completed
            </p>
          </CardContent>
        </Card>

        <Card className="card-gradient-success hover:-translate-y-0.5 transition-transform duration-200">
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--text-secondary)]">Tasks &amp; Habits Done</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#629543]/20 text-[#88be66]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="text-3xl font-semibold">
              <AnimatedNumber value={totalCompletedAllTime} />
            </p>
            <p className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
              {todayCompleted}/{todayActivities.length} today
            </p>
          </CardContent>
        </Card>

        <Card className="card-gradient-brand hover:-translate-y-0.5 transition-transform duration-200">
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--text-secondary)]">Days in a Row</p>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8B5CF6]/18 text-[#a78bfa]">
                <Flame className="h-4 w-4" />
              </div>
            </div>
            <p className="text-3xl font-semibold">
              <AnimatedNumber value={streakStats.currentStreak} suffix="d" />
            </p>
            <p className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
              Best: {streakStats.longestStreak} days
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Empty State */}
      {!loadingData && !hasAnyData ? (
        <EmptyState
          icon={Target}
          title="Start your Year One journey"
          description="Create your first goal, add today's activities, or start a simple habit—no complicated setup required."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild size="sm">
                <Link href="/goals">
                  <Plus className="h-3.5 w-3.5" />
                  Create Your First Goal
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href="/habits">Add a Habit</Link>
              </Button>
            </div>
          }
          className="py-16"
        />
      ) : (
        <div className="flex flex-col gap-5">
          {/* Today's Focus + Weekly Overview */}
          <div
            className="grid grid-cols-1 lg:grid-cols-12 gap-5"
            style={{
              order: Math.min(widgetOrder("today_activities"), widgetOrder("weekly_performance")),
            }}
          >
            {isWidgetEnabled("today_activities") && (
              <Card className="lg:col-span-5 flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="text-base">Today&apos;s Focus</CardTitle>
                    <CardDescription className="font-mono tabular-nums">
                      {todayCompleted}/{todayActivities.length} completed · {todayPct}%
                    </CardDescription>
                  </div>
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/tracker?date=${todayKey}`}>
                      Open <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4 flex-1">
                  <Progress value={todayPct} variant="success" />
                  {todayActivities.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-8 px-4 text-center space-y-2">
                      <p className="text-xs text-[var(--text-secondary)]">
                        Nothing planned for today yet.
                      </p>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/tracker?date=${todayKey}`}>Add a task</Link>
                      </Button>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {todayActivities.slice(0, 6).map((a) => {
                        const done = a.status === "completed";
                        return (
                          <li key={a.id}>
                            <button
                              type="button"
                              onClick={() => void handleToggleActivity(a)}
                              className="group flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-left text-xs hover:border-[var(--border-strong)] transition-all cursor-pointer"
                            >
                              <motion.span
                                whileTap={{ scale: 0.85 }}
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                  done
                                    ? "border-[#629543] bg-[#629543] text-white"
                                    : "border-[var(--border-strong)] group-hover:border-[#8B5CF6]"
                                }`}
                              >
                                {done && <Check className="h-3 w-3" strokeWidth={2.75} />}
                              </motion.span>
                              <span
                                className={`truncate flex-1 ${
                                  done ? "line-through text-[var(--text-tertiary)]" : ""
                                }`}
                              >
                                {a.title}
                              </span>
                              {a.scheduledTime && (
                                <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                                  {formatTimeDisplay(a.scheduledTime, settings.timeFormat ?? "12h")}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )}

            {isWidgetEnabled("weekly_performance") && (
              <Card
                className={
                  isWidgetEnabled("today_activities") ? "lg:col-span-7" : "lg:col-span-12"
                }
              >
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Last 7 Days</CardTitle>
                    <CardDescription className="tabular-nums">
                      Active on {Math.round((weeklyConsistency / 100) * 7)} of the last 7 days ({weeklyConsistency}%).
                    </CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/analytics">
                      Your Progress <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  <WeeklyPerformanceChart data={weeklySeries} />
                </CardContent>
              </Card>
            )}
          </div>

          {/* Goals Overview */}
          {isWidgetEnabled("goals") && (
            <div style={{ order: widgetOrder("goals") }}>
              {loadingData ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-36 rounded-2xl" />
                  ))}
                </div>
              ) : activeGoals.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="No active goals yet"
                  description="Create your first goal to track progress directly on your dashboard."
                  action={
                    <Button asChild size="sm">
                      <Link href="/goals">
                        <Plus className="h-3.5 w-3.5" />
                        Create Goal
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Goals Overview</h2>
                    <Link
                      href="/goals"
                      className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      View all <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    {activeGoals.slice(0, 4).map((goal) => {
                      const pct = calculateGoalProgress(goal, milestones);
                      const cat = categories.find((c) => c.id === goal.categoryId);
                      return (
                        <Card
                          key={goal.id}
                          className="hover:-translate-y-0.5 hover:border-[var(--border-strong)] transition-all duration-200"
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] truncate">
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cat?.color || goal.color || "#8B5CF6" }}
                                />
                                {cat?.name || "Goal"}
                              </span>
                              <Badge variant="accent" className="font-mono">
                                {pct}%
                              </Badge>
                            </div>
                            <CardTitle className="text-sm pt-1.5 truncate">
                              {goal.name}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <Progress value={pct} />
                            <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
                              <span className="capitalize">{goal.status}</span>
                              <span>Due {formatShortDate(goal.deadline)}</span>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Signature Contribution Heatmap */}
          {isWidgetEnabled("heatmap") && (
            <div style={{ order: widgetOrder("heatmap") }}>
              <Card className="gradient-border">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Your Year at a Glance</CardTitle>
                    <CardDescription>
                      Every colored square marks a day you showed up in {activeYear}.
                    </CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/activity">
                      Full View <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  <ActivityHeatmap
                    year={activeYear}
                    onYearChange={setActiveYear}
                    activities={activities}
                    habitLogs={habitLogs}
                    dailyEntries={dailyEntries}
                    goals={goals}
                    habits={habits}
                    scoring={settings.scoring}
                    restDays={settings.restDays}
                    restWeekdays={settings.restWeekdays}
                    todayKey={todayKey}
                    compact
                    showControls
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {/* Habits Today */}
          {isWidgetEnabled("habits") && dueHabits.length > 0 && (
            <div style={{ order: widgetOrder("habits") }}>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Repeat className="h-4 w-4 text-[#8B5CF6]" />
                    <CardTitle>Today&apos;s Habits</CardTitle>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/habits">Manage</Link>
                  </Button>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {dueHabits.map((h) => {
                    const done = habitLogs.some(
                      (l) => l.habitId === h.id && l.date === todayKey && l.completed
                    );
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => void handleToggleHabit(h.id)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs transition-all cursor-pointer ${
                          done
                            ? "border-[#629543]/45 bg-[#629543]/14"
                            : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            done
                              ? "border-[#629543] bg-[#629543] text-white"
                              : "border-[var(--border-strong)]"
                          }`}
                        >
                          {done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span className="truncate font-medium">{h.name}</span>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Active Challenges Summary */}
          {activeChallenges.length > 0 && (
            <div style={{ order: Math.max(widgetOrder("habits") - 1, 1) }}>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Trophy className="h-4 w-4 text-[var(--accent)]" />
                      Active Challenges
                    </CardTitle>
                    <CardDescription>Keep today&apos;s challenge steps moving.</CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/habits">Open</Link>
                  </Button>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeChallenges.slice(0, 4).map((ch) => {
                    const st = computeChallengeStats(ch, challengeLogs, todayKey);
                    return (
                      <Link
                        key={ch.id}
                        href="/habits"
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 hover:border-[var(--accent)]/60 transition-colors"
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
                            <p className="text-[11px] font-mono text-[var(--text-tertiary)]">
                              Day {st.currentDayNumber}/{ch.durationDays} · {st.currentStreak} days in a row
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[var(--accent)] shrink-0">
                          {st.overallProgressPercent}%
                        </span>
                      </Link>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Achievements + Upcoming Milestones */}
          <div
            className="grid grid-cols-1 lg:grid-cols-2 gap-5"
            style={{
              order: Math.min(widgetOrder("achievements"), widgetOrder("milestones")),
            }}
          >
            {isWidgetEnabled("achievements") && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-[#8B5CF6]" />
                    Recent Achievements
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {recentAchievements.length === 0 ? (
                    <p className="text-xs text-[var(--text-tertiary)] py-5 text-center border border-dashed border-[var(--border-subtle)] rounded-xl bg-[var(--bg-secondary)]">
                      Completed milestones and activities appear here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border-subtle)]">
                      {recentAchievements.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between py-2.5 text-xs"
                        >
                          <span className="truncate">{item.title}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant="success">{item.kind}</Badge>
                            <span className="font-mono text-[10px] text-[var(--text-tertiary)]">
                              {formatShortDate(item.date)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )}

            {isWidgetEnabled("milestones") && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Flag className="h-4 w-4 text-[#629543]" />
                    Upcoming Milestones
                  </CardTitle>
                  <Link
                    href="/goals"
                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    View all
                  </Link>
                </CardHeader>
                <CardContent>
                  {upcomingMilestones.length === 0 ? (
                    <p className="text-xs text-[var(--text-tertiary)] py-5 text-center border border-dashed border-[var(--border-subtle)] rounded-xl bg-[var(--bg-secondary)]">
                      Add milestones inside My Goals to track checkpoints.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border-subtle)]">
                      {upcomingMilestones.map((ms) => (
                        <li
                          key={ms.id}
                          className="flex items-center justify-between py-2.5 text-xs"
                        >
                          <span className="truncate">{ms.title}</span>
                          <Badge
                            variant={ms.dueDate < todayKey ? "danger" : "secondary"}
                            className="font-mono shrink-0"
                          >
                            {formatShortDate(ms.dueDate)}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
