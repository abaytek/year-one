import { requireSupabase } from "@/lib/supabase/client";
import {
  fromGoalRow,
  fromMilestoneRow,
  toGoalRow,
  toMilestoneRow,
} from "@/lib/supabase/mappers";
import type { Goal, Milestone } from "@/lib/types";
import { clamp, generateId } from "@/lib/utils";

export function calculateGoalProgress(goal: Goal, milestones: Milestone[] = []): number {
  if (goal.type === "boolean") {
    return goal.currentValue >= 1 || goal.status === "completed" ? 100 : 0;
  }
  if (goal.type === "percentage") {
    return clamp(Math.round(goal.currentValue), 0, 100);
  }
  if (goal.type === "project") {
    const goalMs = milestones.filter((m) => m.goalId === goal.id);
    if (goalMs.length > 0) {
      const done = goalMs.filter((m) => m.completed).length;
      return clamp(Math.round((done / goalMs.length) * 100), 0, 100);
    }
    if (goal.targetValue <= 0) return 0;
    return clamp(Math.round((goal.currentValue / goal.targetValue) * 100), 0, 100);
  }

  const span = goal.targetValue - goal.startValue;
  if (span > 0 && goal.currentValue >= goal.startValue) {
    return clamp(Math.round(((goal.currentValue - goal.startValue) / span) * 100), 0, 100);
  }
  if (goal.targetValue <= 0) return 0;
  return clamp(Math.round((goal.currentValue / goal.targetValue) * 100), 0, 100);
}

export async function listGoals(uid: string): Promise<Goal[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", uid)
    .order("sort_order", { ascending: true })
    .order("deadline", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromGoalRow);
}

export async function saveGoal(
  uid: string,
  input: Omit<Goal, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<Goal> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("goal");
  const goal: Goal = {
    id,
    name: input.name.trim(),
    description: input.description.trim(),
    categoryId: input.categoryId || "",
    icon: input.icon || "target",
    color: input.color || "#7775F5",
    type: input.type,
    unit: input.unit.trim(),
    startValue: Number(input.startValue) || 0,
    targetValue: Number(input.targetValue) || 0,
    currentValue: Number(input.currentValue) || 0,
    startDate: input.startDate,
    deadline: input.deadline,
    priority: input.priority,
    status: input.status,
    notes: input.notes?.trim() ?? "",
    sortOrder: input.sortOrder ?? 0,
    history: input.history ?? [],
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("goals")
    .upsert(toGoalRow(uid, goal), { onConflict: "id" });
  if (error) throw error;
  return goal;
}

export async function duplicateGoal(uid: string, goal: Goal, todayKey: string): Promise<Goal> {
  return saveGoal(uid, {
    ...goal,
    id: undefined,
    createdAt: undefined,
    name: `${goal.name} (Copy)`,
    startDate: todayKey,
    status: "active",
    history: [],
    sortOrder: (goal.sortOrder ?? 0) + 1,
  });
}

export async function deleteGoal(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("goals")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function listMilestones(uid: string): Promise<Milestone[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("milestones")
    .select("*")
    .eq("user_id", uid)
    .order("due_date", { ascending: true })
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromMilestoneRow);
}

export async function saveMilestone(
  uid: string,
  input: Omit<Milestone, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<Milestone> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("ms");
  const milestone: Milestone = {
    id,
    goalId: input.goalId,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    dueDate: input.dueDate,
    targetValue: input.targetValue,
    completed: Boolean(input.completed),
    completedAt: input.completed ? input.completedAt ?? now : undefined,
    sortOrder: input.sortOrder ?? 0,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("milestones")
    .upsert(toMilestoneRow(uid, milestone), { onConflict: "id" });
  if (error) throw error;
  return milestone;
}

export async function deleteMilestone(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("milestones")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}
