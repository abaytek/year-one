import { requireSupabase } from "@/lib/supabase/client";
import {
  fromHabitLogRow,
  fromHabitRow,
  toHabitLogRow,
  toHabitRow,
} from "@/lib/supabase/mappers";
import type { Habit, HabitLog } from "@/lib/types";
import { addDaysToKey, clamp, generateId, parseDateKey } from "@/lib/utils";

export function habitLogId(habitId: string, date: string): string {
  return `${habitId}_${date}`;
}

export async function listHabits(uid: string): Promise<Habit[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("habits")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromHabitRow);
}

export async function saveHabit(
  uid: string,
  input: Omit<Habit, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<Habit> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("hab");
  const record: Habit = {
    id,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    goalId: input.goalId || "",
    categoryId: input.categoryId || "",
    color: input.color || "#35B879",
    frequency: input.frequency || "daily",
    weekdays: (input.weekdays ?? [1, 2, 3, 4, 5])
      .map((d) => Math.trunc(d))
      .filter((d) => d >= 0 && d <= 6),
    weeklyTarget: clamp(Number(input.weeklyTarget) || 3, 0, 100),
    intervalDays: clamp(Math.trunc(Number(input.intervalDays) || 2), 1, 366),
    targetPerDay: clamp(Number(input.targetPerDay) || 1, 0, 10000),
    unit: input.unit?.trim() ?? "",
    reminderTime: input.reminderTime || "",
    startDate: input.startDate,
    endDate: input.endDate || "",
    archived: Boolean(input.archived),
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("habits")
    .upsert(toHabitRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function deleteHabit(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("habits")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function listHabitLogs(uid: string, year?: number): Promise<HabitLog[]> {
  const supabase = requireSupabase();
  let query = supabase.from("habit_logs").select("*").eq("user_id", uid);
  if (year) {
    // Include trailing December of previous year so rolling 14-day/30-day
    // habit grids crossing Dec -> Jan never miss logs.
    query = query.gte("date", `${year - 1}-12-01`).lte("date", `${year}-12-31`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(fromHabitLogRow);
}

export async function toggleHabitLog(
  uid: string,
  habitId: string,
  date: string,
  completed: boolean,
  value: number = completed ? 1 : 0,
  existingCreatedAt?: string
): Promise<HabitLog> {
  const now = new Date().toISOString();
  const id = habitLogId(habitId, date);
  const record: HabitLog = {
    id,
    habitId,
    date,
    completed,
    value: clamp(Number(value) || 0, 0, 1000000),
    createdAt: existingCreatedAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("habit_logs")
    .upsert(toHabitLogRow(uid, record), { onConflict: "user_id,habit_id,date" });
  if (error) throw error;
  return record;
}

export function isHabitDueOnDate(habit: Habit, dateKey: string): boolean {
  if (habit.archived) return false;
  if (dateKey < habit.startDate) return false;
  if (habit.endDate && dateKey > habit.endDate) return false;

  if (habit.frequency === "daily" || habit.frequency === "weekly") return true;
  if (habit.frequency === "weekdays") {
    const dow = parseDateKey(dateKey).getUTCDay();
    return (habit.weekdays ?? []).includes(dow);
  }
  if (habit.frequency === "custom_interval") {
    const interval = Math.max(habit.intervalDays || 1, 1);
    const diffDays = Math.floor(
      (parseDateKey(dateKey).getTime() - parseDateKey(habit.startDate).getTime()) / 86_400_000
    );
    return diffDays % interval === 0;
  }
  return true;
}

export function computeHabitStats(habit: Habit, logs: HabitLog[], todayKey: string) {
  const habitLogs = logs.filter((l) => l.habitId === habit.id && l.completed);
  const doneSet = new Set(habitLogs.map((l) => l.date));

  let currentStreak = 0;
  let cursor = doneSet.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);
  for (let i = 0; i < 366; i++) {
    if (cursor < habit.startDate) break;
    if (doneSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToKey(cursor, -1);
    } else if (!isHabitDueOnDate(habit, cursor)) {
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }

  let longestStreak = 0;
  let running = 0;
  let scan = habit.startDate;
  for (let i = 0; i < 400 && scan <= todayKey; i++) {
    if (doneSet.has(scan)) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (isHabitDueOnDate(habit, scan)) {
      running = 0;
    }
    scan = addDaysToKey(scan, 1);
  }

  let due30 = 0;
  let done30 = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDaysToKey(todayKey, -i);
    if (d < habit.startDate) break;
    if (isHabitDueOnDate(habit, d)) {
      due30 += 1;
      if (doneSet.has(d)) done30 += 1;
    }
  }
  const completionRate = due30 > 0 ? clamp(Math.round((done30 / due30) * 100), 0, 100) : 0;

  return {
    currentStreak,
    longestStreak,
    completionRate,
    totalCompletions: doneSet.size,
    doneSet,
  };
}
