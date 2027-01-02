"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { BarChart3, CheckCircle2, Flag, Repeat, Activity as ActivityIcon } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import {
  buildCategoryDistribution,
  buildDailyTrendSeries,
  buildGoalProgressSeries,
  buildHabitConsistencySeries,
  buildMonthlyPerformanceSeries,
  buildWeeklyPerformanceSeries,
  type AnalyticsFilters,
} from "@/lib/services/analytics.service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { DateRangePicker, type DateRangeValue } from "@/components/ui/date-range-picker";
import { WeeklyReviewCard } from "@/components/dashboard/weekly-review-card";
import { addDaysToKey, parseDateKey } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DailyActivityAreaChart = dynamic(
  () => import("@/components/charts/analytics-suite").then((m) => m.DailyActivityAreaChart),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> }
);
const WeeklyBarChart = dynamic(
  () => import("@/components/charts/analytics-suite").then((m) => m.WeeklyBarChart),
  { ssr: false, loading: () => <Skeleton className="h-60 w-full rounded-xl" /> }
);
const MonthlyCompletionChart = dynamic(
  () => import("@/components/charts/analytics-suite").then((m) => m.MonthlyCompletionChart),
  { ssr: false, loading: () => <Skeleton className="h-60 w-full rounded-xl" /> }
);
const CategoryPieChart = dynamic(
  () => import("@/components/charts/analytics-suite").then((m) => m.CategoryPieChart),
  { ssr: false, loading: () => <Skeleton className="h-60 w-full rounded-xl" /> }
);
const GoalProgressBarChart = dynamic(
  () => import("@/components/charts/analytics-suite").then((m) => m.GoalProgressBarChart),
  { ssr: false, loading: () => <Skeleton className="h-60 w-full rounded-xl" /> }
);

export default function AnalyticsPage() {
  const {
    settings,
    categories,
    goals,
    milestones,
    activities,
    habits,
    habitLogs,
    todayKey,
    activeYear,
  } = useData();

  const [customRange, setCustomRange] = React.useState<DateRangeValue>({
    start: addDaysToKey(todayKey, -29),
    end: todayKey,
  });
  const [filters, setFilters] = React.useState<AnalyticsFilters>({
    daysRange: 30,
    goalId: "all",
    categoryId: "all",
    activityType: "all",
  });

  const filteredActs = React.useMemo(() => {
    const start = customRange.start;
    const end = customRange.end;
    return activities.filter((a) => {
      if (start && a.date < start) return false;
      if (end && a.date > end) return false;
      if (filters.goalId !== "all" && a.goalId !== filters.goalId) return false;
      if (filters.categoryId !== "all" && a.categoryId !== filters.categoryId) return false;
      if (filters.activityType !== "all" && a.activityType !== filters.activityType) return false;
      return true;
    });
  }, [activities, customRange, filters]);

  const effectiveDays = React.useMemo(() => {
    if (!customRange.start || !customRange.end) return filters.daysRange;
    const diff =
      Math.floor(
        (parseDateKey(customRange.end).getTime() - parseDateKey(customRange.start).getTime()) /
          86_400_000
      ) + 1;
    return Math.min(Math.max(diff, 1), 366);
  }, [customRange, filters.daysRange]);

  const insufficientData =
    filteredActs.length === 0 && habitLogs.length === 0 && goals.length === 0;

  const totalDone = filteredActs.filter((a) => a.status === "completed").length;
  const totalSched = filteredActs.filter((a) => a.status !== "skipped").length;
  const completionRate = totalSched > 0 ? Math.round((totalDone / totalSched) * 100) : 0;
  const completedMilestones = milestones.filter((m) => m.completed).length;

  const dailySeries = React.useMemo(
    () => buildDailyTrendSeries(filteredActs, habitLogs, customRange.end || todayKey, effectiveDays),
    [filteredActs, habitLogs, customRange.end, todayKey, effectiveDays]
  );
  const weeklySeries = React.useMemo(
    () => buildWeeklyPerformanceSeries(filteredActs, habitLogs, todayKey, 8),
    [filteredActs, habitLogs, todayKey]
  );
  const monthlySeries = React.useMemo(
    () => buildMonthlyPerformanceSeries(filteredActs, habitLogs, activeYear),
    [filteredActs, habitLogs, activeYear]
  );
  const categoryDist = React.useMemo(
    () => buildCategoryDistribution(filteredActs, categories),
    [filteredActs, categories]
  );
  const goalSeries = React.useMemo(
    () => buildGoalProgressSeries(goals, milestones),
    [goals, milestones]
  );
  const habitSeries = React.useMemo(
    () => buildHabitConsistencySeries(habits, habitLogs, todayKey),
    [habits, habitLogs, todayKey]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <BarChart3 className="h-6 w-6 text-[#8B5CF6]" />
            <span className="text-gradient">Your Progress</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            See how your goals, habits, and daily tasks are adding up over time.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <DateRangePicker
            value={customRange}
            onChange={(next) => {
              setCustomRange(next);
              const diff =
                next.start && next.end
                  ? Math.floor(
                      (parseDateKey(next.end).getTime() - parseDateKey(next.start).getTime()) /
                        86_400_000
                    ) + 1
                  : 30;
              setFilters((f) => ({
                ...f,
                daysRange: diff <= 7 ? 7 : diff <= 31 ? 30 : diff <= 92 ? 90 : 365,
              }));
            }}
            todayKey={todayKey}
            dateFormat={settings.dateFormat}
            weekStartDay={settings.weekStartDay}
            size="sm"
            align="end"
          />

          <Select
            value={filters.goalId}
            onValueChange={(v) => setFilters((f) => ({ ...f, goalId: v }))}
          >
            <SelectTrigger className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All goals</SelectItem>
              {goals.map((g) => (
                <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.categoryId}
            onValueChange={(v) => setFilters((f) => ({ ...f, categoryId: v }))}
          >
            <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.activityType}
            onValueChange={(v) => setFilters((f) => ({ ...f, activityType: v }))}
          >
            <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All labels</SelectItem>
              {settings.customActivityTypes.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {insufficientData ? (
        <EmptyState
          icon={BarChart3}
          title="Not enough data yet"
          description="Log a few daily activities, habits, or goals so we can compute meaningful trends and comparisons without fabricated numbers."
          action={
            <Button asChild size="sm">
              <Link href={`/tracker?date=${todayKey}`}>Log Today&apos;s Activity</Link>
            </Button>
          }
          className="py-16"
        />
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)]">
                  <ActivityIcon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-secondary)]">Completion Rate</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[var(--success)]">
                    {completionRate}%
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-secondary)]">Completed Actions</p>
                  <p className="text-xl font-semibold font-mono tabular-nums">{totalDone}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-elevated)]">
                  <Flag className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-secondary)]">Milestones Done</p>
                  <p className="text-xl font-semibold font-mono tabular-nums">
                    {completedMilestones}/{milestones.length}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-elevated)]">
                  <Repeat className="h-4 w-4 text-[var(--success)]" />
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-secondary)]">Active Habits</p>
                  <p className="text-xl font-semibold font-mono tabular-nums">
                    {habits.filter((h) => !h.archived).length}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Daily Activity Trend</CardTitle>
              <CardDescription>Completed activities and habits over the selected period.</CardDescription>
            </CardHeader>
            <CardContent>
              <DailyActivityAreaChart data={dailySeries} />
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle>Weekly Performance</CardTitle></CardHeader>
              <CardContent><WeeklyBarChart data={weeklySeries} /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Monthly Performance ({activeYear})</CardTitle></CardHeader>
              <CardContent><MonthlyCompletionChart data={monthlySeries} /></CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle>Activity Distribution</CardTitle></CardHeader>
              <CardContent><CategoryPieChart data={categoryDist} /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Goal Progress</CardTitle></CardHeader>
              <CardContent><GoalProgressBarChart data={goalSeries} /></CardContent>
            </Card>
          </div>

          {habitSeries.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Habit Consistency (30 Days)</CardTitle>
                <CardDescription>Completion rate and active streak per habit.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {habitSeries.map((h) => (
                  <div key={h.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{h.name}</span>
                      <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                        {h.rate}% · {h.streak}d streak
                      </span>
                    </div>
                    <Progress value={h.rate} indicatorColor={h.color} />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <WeeklyReviewCard />
        </>
      )}
    </motion.div>
  );
}
