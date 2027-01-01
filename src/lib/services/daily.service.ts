import { requireSupabase } from "@/lib/supabase/client";
import {
  fromActivityRow,
  fromDailyEntryRow,
  toActivityRow,
  toDailyEntryRow,
} from "@/lib/supabase/mappers";
import type { Activity, DailyEntry, HabitLog, ScoringConfig } from "@/lib/types";
import { addDaysToKey, clamp, generateId, parseDateKey } from "@/lib/utils";

export function computeIntensityLevel(
  score: number,
  completionPercent: number,
  completedCount: number,
  scoring: ScoringConfig
): 0 | 1 | 2 | 3 | 4 {
  if (completedCount <= 0 && score <= 0) return 0;
  const metric =
    scoring.mode === "weighted_points"
      ? score
      : scoring.mode === "activity_count"
        ? completedCount
        : completionPercent;
  if (metric >= scoring.level4Threshold) return 4;
  if (metric >= scoring.level3Threshold) return 3;
  if (metric >= scoring.level2Threshold) return 2;
  if (metric >= scoring.level1Threshold) return 1;
  return 1;
}

export async function listActivities(uid: string, year?: number): Promise<Activity[]> {
  const supabase = requireSupabase();
  let query = supabase.from("activities").select("*").eq("user_id", uid);
  if (year) {
    query = query.gte("date", `${year}-01-01`).lte("date", `${year}-12-31`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? [])
    .map(fromActivityRow)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        (a.scheduledTime || "99:99").localeCompare(b.scheduledTime || "99:99")
    );
}

export async function saveActivity(
  uid: string,
  input: Omit<Activity, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<Activity> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("act");
  const record: Activity = {
    id,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    goalId: input.goalId || "",
    categoryId: input.categoryId || "",
    activityType: input.activityType || "",
    date: input.date,
    scheduledTime: input.scheduledTime || "",
    durationMinutes: Number(input.durationMinutes) || 0,
    priority: input.priority || "medium",
    weight: Number(input.weight) || 1,
    status: input.status || "not_started",
    repeat: input.repeat || "none",
    sortOrder: typeof input.sortOrder === "number" ? input.sortOrder : undefined,
    notes: input.notes?.trim() ?? "",
    completedAt:
      input.status === "completed" ? input.completedAt ?? now : undefined,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("activities")
    .upsert(toActivityRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function deleteActivity(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function batchSaveActivities(
  uid: string,
  updates: Activity[]
): Promise<void> {
  if (updates.length === 0) return;
  const supabase = requireSupabase();
  const now = new Date().toISOString();
  const rows = updates.map((act) =>
    toActivityRow(uid, {
      ...act,
      title: act.title.trim(),
      description: act.description?.trim() ?? "",
      goalId: act.goalId || "",
      categoryId: act.categoryId || "",
      activityType: act.activityType || "",
      scheduledTime: act.scheduledTime || "",
      durationMinutes: Number(act.durationMinutes) || 0,
      weight: Number(act.weight) || 1,
      sortOrder: typeof act.sortOrder === "number" ? act.sortOrder : undefined,
      notes: act.notes?.trim() ?? "",
      completedAt:
        act.status === "completed" ? act.completedAt ?? now : undefined,
      updatedAt: now,
    })
  );
  const { error } = await supabase
    .from("activities")
    .upsert(rows, { onConflict: "id" });
  if (error) throw error;
}

export async function batchDeleteActivities(
  uid: string,
  ids: string[]
): Promise<void> {
  if (ids.length === 0) return;
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("user_id", uid)
    .in("id", ids);
  if (error) throw error;
}

export async function createRepeatingActivities(
  uid: string,
  base: Omit<Activity, "id" | "createdAt" | "updatedAt">,
  occurrences: number = 7
): Promise<Activity[]> {
  if (base.repeat === "none") {
    return [await saveActivity(uid, base)];
  }
  const now = new Date().toISOString();
  const created: Activity[] = [];
  let cursor = base.date;

  for (let i = 0; i < occurrences; i++) {
    if (i > 0) {
      if (base.repeat === "daily") {
        cursor = addDaysToKey(cursor, 1);
      } else if (base.repeat === "weekly") {
        cursor = addDaysToKey(cursor, 7);
      } else if (base.repeat === "weekdays") {
        do {
          cursor = addDaysToKey(cursor, 1);
        } while ([0, 6].includes(parseDateKey(cursor).getUTCDay()));
      }
    }
    const id = generateId("act");
    created.push({
      ...base,
      id,
      date: cursor,
      title: base.title.trim(),
      description: base.description?.trim() ?? "",
      goalId: base.goalId || "",
      categoryId: base.categoryId || "",
      activityType: base.activityType || "",
      scheduledTime: base.scheduledTime || "",
      durationMinutes: Number(base.durationMinutes) || 0,
      weight: Number(base.weight) || 1,
      status: i === 0 ? base.status : "not_started",
      notes: base.notes?.trim() ?? "",
      createdAt: now,
      updatedAt: now,
    });
  }
  await batchSaveActivities(uid, created);
  return created;
}

// DAILY ENTRIES
export async function listDailyEntries(uid: string, year?: number): Promise<DailyEntry[]> {
  const supabase = requireSupabase();
  let query = supabase.from("daily_entries").select("*").eq("user_id", uid);
  if (year) {
    query = query.gte("date", `${year}-01-01`).lte("date", `${year}-12-31`);
  }
  const { data, error } = await query.order("date", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromDailyEntryRow);
}

export async function saveDailyEntry(
  uid: string,
  entry: Omit<DailyEntry, "id" | "createdAt" | "updatedAt"> & { createdAt?: string }
): Promise<DailyEntry> {
  const now = new Date().toISOString();
  const record: DailyEntry = {
    ...entry,
    id: entry.date,
    createdAt: entry.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("daily_entries")
    .upsert(toDailyEntryRow(uid, record), { onConflict: "user_id,date" });
  if (error) throw error;
  return record;
}

export function isScheduledRestDay(
  dateKey: string,
  restDays: string[],
  restWeekdays: number[],
  entryIsRestDay?: boolean
): boolean {
  if (entryIsRestDay) return true;
  if (restDays.includes(dateKey)) return true;
  const dow = parseDateKey(dateKey).getUTCDay();
  return restWeekdays.includes(dow);
}

export function computeDailySummary(
  date: string,
  dayActivities: Activity[],
  dayHabitLogs: HabitLog[],
  scoring: ScoringConfig,
  isRestDay: boolean,
  existing?: DailyEntry
): DailyEntry {
  const now = new Date().toISOString();
  const completedActs = dayActivities.filter((a) => a.status === "completed");
  const skippedActs = dayActivities.filter((a) => a.status === "skipped");
  const activeActs = dayActivities.filter((a) => a.status !== "skipped");
  const completedHabits = dayHabitLogs.filter((l) => l.completed);

  const completedCount = completedActs.length + completedHabits.length;
  const totalCount = activeActs.length + dayHabitLogs.length;
  const score =
    Math.round(
      (completedActs.reduce((s, a) => s + (a.weight || 1), 0) + completedHabits.length) *
        10
    ) / 10;

  const target = Math.max(
    existing?.dailyTarget || scoring.dailyActivityTarget || activeActs.length || 1,
    1
  );
  const denominator =
    scoring.mode === "percentage"
      ? Math.max(
          target,
          activeActs.length ? Math.min(target, activeActs.length + completedHabits.length) : target
        )
      : target;

  const completionPercent = clamp(Math.round((completedCount / denominator) * 100), 0, 100);
  const intensityLevel = computeIntensityLevel(score, completionPercent, completedCount, scoring);

  return {
    id: date,
    date,
    isRestDay,
    dailyTarget: target,
    completedCount,
    totalCount,
    skippedCount: skippedActs.length,
    score,
    completionPercent,
    intensityLevel,
    priorities: existing?.priorities ?? [],
    notes: existing?.notes ?? "",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalRestDays: number;
  totalCompletedActivities: number;
}

export function computeStreaksWithRestDays(
  activeDates: Set<string>,
  restDayCheck: (dateKey: string) => boolean,
  todayKey: string,
  allDatesInYear: string[],
  totalCompletedActivities: number
): StreakStats {
  let currentStreak = 0;
  let cursor = todayKey;

  if (!activeDates.has(cursor) && !restDayCheck(cursor)) {
    cursor = addDaysToKey(cursor, -1);
  }

  for (let i = 0; i < 400; i++) {
    if (activeDates.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToKey(cursor, -1);
    } else if (restDayCheck(cursor)) {
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }

  let longestStreak = 0;
  let running = 0;
  let totalRestDays = 0;
  for (const d of allDatesInYear) {
    if (d > todayKey) break;
    if (activeDates.has(d)) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (restDayCheck(d)) {
      totalRestDays += 1;
    } else {
      running = 0;
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: activeDates.size,
    totalRestDays,
    totalCompletedActivities,
  };
}
