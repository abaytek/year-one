import type {
  Activity,
  Category,
  Goal,
  Habit,
  HabitLog,
  Milestone,
} from "@/lib/types";
import { addDaysToKey, formatShortDate, monthLabel } from "@/lib/utils";
import { calculateGoalProgress } from "./goals.service";
import { computeHabitStats } from "./habits.service";

export interface AnalyticsFilters {
  daysRange: 7 | 30 | 90 | 365;
  goalId: string; // "all" or specific id
  categoryId: string; // "all" or specific id
  activityType: string; // "all" or specific type
}

export function filterActivities(
  activities: Activity[],
  todayKey: string,
  filters: AnalyticsFilters
): Activity[] {
  const startDate = addDaysToKey(todayKey, -(filters.daysRange - 1));
  return activities.filter((a) => {
    if (a.date < startDate || a.date > todayKey) return false;
    if (filters.goalId !== "all" && a.goalId !== filters.goalId) return false;
    if (filters.categoryId !== "all" && a.categoryId !== filters.categoryId) return false;
    if (filters.activityType !== "all" && a.activityType !== filters.activityType) return false;
    return true;
  });
}

export function buildDailyTrendSeries(
  activities: Activity[],
  habitLogs: HabitLog[],
  todayKey: string,
  days: number
) {
  const actMap = new Map<string, { completed: number; total: number }>();
  for (const a of activities) {
    if (a.status === "skipped") continue;
    const prev = actMap.get(a.date) ?? { completed: 0, total: 0 };
    prev.total += 1;
    if (a.status === "completed") prev.completed += 1;
    actMap.set(a.date, prev);
  }
  const habMap = new Map<string, number>();
  for (const l of habitLogs) {
    if (l.completed) habMap.set(l.date, (habMap.get(l.date) ?? 0) + 1);
  }

  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDaysToKey(todayKey, -i);
    const a = actMap.get(key) ?? { completed: 0, total: 0 };
    const h = habMap.get(key) ?? 0;
    const done = a.completed + h;
    const total = a.total + h;
    out.push({
      date: key,
      label: formatShortDate(key),
      completed: done,
      completion: total > 0 ? Math.round((done / total) * 100) : 0,
    });
  }
  return out;
}

export function buildWeeklyPerformanceSeries(
  activities: Activity[],
  habitLogs: HabitLog[],
  todayKey: string,
  weeks: number = 8
) {
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const end = addDaysToKey(todayKey, -w * 7);
    const start = addDaysToKey(end, -6);
    const wkActs = activities.filter((a) => a.date >= start && a.date <= end && a.status !== "skipped");
    const wkDone = wkActs.filter((a) => a.status === "completed").length;
    const wkHabDone = habitLogs.filter((l) => l.date >= start && l.date <= end && l.completed).length;
    const denom = Math.max(wkActs.length + wkHabDone, 0);
    out.push({
      week: formatShortDate(start),
      completed: wkDone + wkHabDone,
      completion: denom > 0 ? Math.round(((wkDone + wkHabDone) / denom) * 100) : 0,
      activeDays: new Set([
        ...wkActs.filter((a) => a.status === "completed").map((a) => a.date),
        ...habitLogs.filter((l) => l.date >= start && l.date <= end && l.completed).map((l) => l.date),
      ]).size,
    });
  }
  return out;
}

export function buildMonthlyPerformanceSeries(
  activities: Activity[],
  habitLogs: HabitLog[],
  year: number
) {
  const buckets = Array.from({ length: 12 }, (_, m) => ({
    month: monthLabel(m),
    completed: 0,
    total: 0,
    activeDates: new Set<string>(),
  }));
  for (const a of activities) {
    if (!a.date.startsWith(`${year}-`) || a.status === "skipped") continue;
    const m = Number(a.date.slice(5, 7)) - 1;
    if (m < 0 || m > 11) continue;
    buckets[m].total += 1;
    if (a.status === "completed") {
      buckets[m].completed += 1;
      buckets[m].activeDates.add(a.date);
    }
  }
  for (const l of habitLogs) {
    if (!l.date.startsWith(`${year}-`) || !l.completed) continue;
    const m = Number(l.date.slice(5, 7)) - 1;
    if (m < 0 || m > 11) continue;
    buckets[m].completed += 1;
    buckets[m].total += 1;
    buckets[m].activeDates.add(l.date);
  }
  return buckets.map((b) => ({
    month: b.month,
    completed: b.completed,
    activeDays: b.activeDates.size,
    avgCompletion: b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0,
  }));
}

export function buildCategoryDistribution(
  activities: Activity[],
  categories: Category[]
) {
  const counts = new Map<string, number>();
  for (const a of activities) {
    if (a.status === "completed") {
      const key = a.categoryId || "__uncategorized__";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const items = categories
    .map((c) => ({ name: c.name, color: c.color, value: counts.get(c.id) ?? 0 }))
    .filter((i) => i.value > 0);
  const uncat = counts.get("__uncategorized__") ?? 0;
  if (uncat > 0) {
    items.push({ name: "Uncategorized", color: "#71717A", value: uncat });
  }
  return items.sort((a, b) => b.value - a.value);
}

export function buildGoalProgressSeries(goals: Goal[], milestones: Milestone[]) {
  return goals
    .filter((g) => g.status !== "archived")
    .map((g) => ({
      name: g.name.length > 24 ? `${g.name.slice(0, 24)}…` : g.name,
      progress: calculateGoalProgress(g, milestones),
    }));
}

export function buildHabitConsistencySeries(
  habits: Habit[],
  habitLogs: HabitLog[],
  todayKey: string
) {
  return habits
    .filter((h) => !h.archived)
    .map((h) => {
      const stats = computeHabitStats(h, habitLogs, todayKey);
      return {
        name: h.name,
        color: h.color,
        rate: stats.completionRate,
        streak: stats.currentStreak,
      };
    });
}
