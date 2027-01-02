"use client";

import * as React from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Flag,
  Target,
  Repeat,
  Plus,
  Check,
  Pencil,
  Trash2,
  X,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { deleteActivity, saveActivity } from "@/lib/services/daily.service";
import { isHabitDueOnDate, toggleHabitLog } from "@/lib/services/habits.service";
import { syncHabitToggleToLinkedChallenges } from "@/lib/services/challenges.service";
import { saveMilestone } from "@/lib/services/goals.service";
import { ACTIVITY_STATUS_META, PRIORITY_META } from "@/lib/constants";
import type { Activity, ActivityStatus, Milestone, PriorityLevel } from "@/lib/types";
import {
  addDaysToKey,
  cn,
  formatDisplayDate,
  formatTimeDisplay,
  getWeekDates,
  monthFullLabel,
  weekdayShortLabel,
} from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import {
  FormDisclosure,
  FormField,
  PrioritySelector,
} from "@/components/ui/form-kit";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

const STATUS_OPTIONS: ActivityStatus[] = [
  "not_started",
  "in_progress",
  "completed",
  "skipped",
];

export default function CalendarPage() {
  const { user } = useAuth();
  const {
    settings,
    categories,
    activities,
    goals,
    milestones,
    habits,
    habitLogs,
    challenges,
    challengeLogs,
    todayKey,
    upsertActivityLocal,
    removeActivityLocal,
    upsertHabitLogLocal,
    upsertChallengeLogLocal,
    refreshGoals,
  } = useData();

  const [view, setView] = React.useState<"month" | "week" | "day">("month");
  const [cursorDate, setCursorDate] = React.useState(todayKey);

  // Standalone Day Drawer state (for Month & Week views)
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [drawerDate, setDrawerDate] = React.useState(todayKey);

  // Quick-add input inside drawer / day view
  const [quickTitle, setQuickTitle] = React.useState("");
  const [quickSaving, setQuickSaving] = React.useState(false);

  // Add / Edit Task Modal
  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Activity | null>(null);
  const [taskTitle, setTaskTitle] = React.useState("");
  const [taskDesc, setTaskDesc] = React.useState("");
  const [taskDate, setTaskDate] = React.useState(todayKey);
  const [taskTime, setTaskTime] = React.useState("");
  const [taskDuration, setTaskDuration] = React.useState("");
  const [taskPriority, setTaskPriority] = React.useState<PriorityLevel>("medium");
  const [taskStatus, setTaskStatus] = React.useState<ActivityStatus>("not_started");
  const [taskGoalId, setTaskGoalId] = React.useState("none");
  const [taskCategoryId, setTaskCategoryId] = React.useState("none");
  const [taskSaving, setTaskSaving] = React.useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<Activity | null>(null);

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

  const openDay = (dk: string) => {
    setDrawerDate(dk);
    setCursorDate(dk);
    setQuickTitle("");
    setDrawerOpen(true);
  };

  const openCreateTask = (dk: string) => {
    setEditingTask(null);
    setTaskTitle("");
    setTaskDesc("");
    setTaskDate(dk);
    setTaskTime("");
    setTaskDuration("");
    setTaskPriority("medium");
    setTaskStatus("not_started");
    setTaskGoalId("none");
    setTaskCategoryId("none");
    setTaskDialogOpen(true);
  };

  const openEditTask = (act: Activity) => {
    setEditingTask(act);
    setTaskTitle(act.title);
    setTaskDesc(act.description || "");
    setTaskDate(act.date);
    setTaskTime(act.scheduledTime || "");
    setTaskDuration(act.durationMinutes ? String(act.durationMinutes) : "");
    setTaskPriority(act.priority);
    setTaskStatus(act.status);
    setTaskGoalId(act.goalId || "none");
    setTaskCategoryId(act.categoryId || "none");
    setTaskDialogOpen(true);
  };

  const handleQuickAdd = async (e: React.FormEvent, targetDate: string) => {
    e.preventDefault();
    if (!user || !quickTitle.trim()) return;
    setQuickSaving(true);
    try {
      const saved = await saveActivity(user.uid, {
        title: quickTitle.trim(),
        date: targetDate,
        priority: "medium",
        weight: 1,
        status: "not_started",
        repeat: "none",
      });
      upsertActivityLocal(saved);
      setQuickTitle("");
      toast.success("Task added");
    } catch {
      toast.error("Could not add task.");
    } finally {
      setQuickSaving(false);
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !taskTitle.trim()) return;
    setTaskSaving(true);
    try {
      const saved = await saveActivity(user.uid, {
        id: editingTask?.id,
        createdAt: editingTask?.createdAt,
        sortOrder: editingTask?.sortOrder,
        repeat: editingTask?.repeat ?? "none",
        weight: editingTask?.weight ?? 1,
        notes: editingTask?.notes ?? "",
        activityType: editingTask?.activityType ?? "",
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        date: taskDate || todayKey,
        scheduledTime: taskTime || "",
        durationMinutes: taskDuration ? Number(taskDuration) : undefined,
        priority: taskPriority,
        status: taskStatus,
        goalId: taskGoalId === "none" ? "" : taskGoalId,
        categoryId: taskCategoryId === "none" ? "" : taskCategoryId,
      });
      upsertActivityLocal(saved);
      setTaskDialogOpen(false);
      toast.success(editingTask ? "Task updated" : "Task added");
    } catch {
      toast.error("Could not save task.");
    } finally {
      setTaskSaving(false);
    }
  };

  const handleToggleTask = async (act: Activity) => {
    if (!user) return;
    const prevStatus = act.status;
    const nextStatus: ActivityStatus = prevStatus === "completed" ? "not_started" : "completed";
    try {
      const updated = await saveActivity(user.uid, { ...act, status: nextStatus });
      upsertActivityLocal(updated);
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
    } catch {
      toast.error("Could not update task.");
    }
  };

  const handleReschedule = async (activityId: string, nextDate: string) => {
    if (!user) return;
    const act = activities.find((a) => a.id === activityId);
    if (!act || act.date === nextDate) return;
    try {
      const updated = await saveActivity(user.uid, { ...act, date: nextDate });
      upsertActivityLocal(updated);
      toast.success(`Moved to ${formatDisplayDate(nextDate, { month: "short", day: "numeric" })}`);
    } catch (err) {
      console.error("Failed rescheduling activity:", err);
      toast.error("Could not move task.");
    }
  };

  const handleDeleteTask = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteActivity(user.uid, deleteTarget.id);
      removeActivityLocal(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Task deleted");
    } catch {
      toast.error("Could not delete task.");
    }
  };

  const handleToggleHabit = async (habitId: string, dk: string) => {
    if (!user) return;
    try {
      const existing = habitLogs.find((l) => l.habitId === habitId && l.date === dk);
      const nextDone = !existing?.completed;
      const saved = await toggleHabitLog(
        user.uid,
        habitId,
        dk,
        nextDone,
        nextDone ? 1 : 0,
        existing?.createdAt
      );
      upsertHabitLogLocal(saved);

      const syncedLogs = await syncHabitToggleToLinkedChallenges(
        user.uid,
        habitId,
        dk,
        nextDone,
        challenges,
        challengeLogs
      );
      for (const sl of syncedLogs) upsertChallengeLogLocal(sl);
      if (nextDone) toast.success("Habit completed");
    } catch {
      toast.error("Could not update habit.");
    }
  };

  const handleToggleMilestone = async (ms: Milestone) => {
    if (!user) return;
    try {
      await saveMilestone(user.uid, { ...ms, completed: !ms.completed });
      await refreshGoals();
      toast.success(!ms.completed ? "Step completed" : "Marked incomplete");
    } catch {
      toast.error("Could not update step.");
    }
  };

  // Month grid aligned to user's weekStartDay
  const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const leading = (firstDow - settings.weekStartDay + 7) % 7;
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const monthCells: Array<string | null> = Array.from({ length: leading }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    monthCells.push(
      `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    );
  }
  while (monthCells.length % 7 !== 0) monthCells.push(null);

  const weekdayLabels = Array.from({ length: 7 }, (_, i) =>
    weekdayShortLabel((settings.weekStartDay + i) % 7)
  );
  const weekDates = getWeekDates(cursorDate, settings.weekStartDay);

  // Reusable day-detail content rendered in both Day Drawer and Day View
  const renderDayPanel = (dk: string, compactMode: boolean) => {
    const dayActs = activities.filter((a) => a.date === dk);
    const doneActs = dayActs.filter((a) => a.status === "completed").length;
    const dueHabits = habits.filter((h) => isHabitDueOnDate(h, dk));
    const dayMs = milestones.filter((m) => m.dueDate === dk);
    const dayGoals = goals.filter((g) => g.deadline === dk && g.status === "active");

    return (
      <div className="space-y-5">
        {/* Quick add task inline */}
        <form onSubmit={(e) => void handleQuickAdd(e, dk)} className="flex gap-2">
          <Input
            placeholder="Quick add a task for this day..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />
          <Button type="submit" size="default" disabled={quickSaving || !quickTitle.trim()}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </form>

        {/* Tasks */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Tasks ({doneActs}/{dayActs.length})
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openCreateTask(dk)}
            >
              <Plus className="h-3.5 w-3.5" />
              Full details
            </Button>
          </div>

          {dayActs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-6 px-4 text-center space-y-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Nothing planned for this day yet.
              </p>
              <Button variant="outline" size="sm" onClick={() => openCreateTask(dk)}>
                <Plus className="h-3.5 w-3.5" />
                Add a Task
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {dayActs.map((a) => {
                const done = a.status === "completed";
                const pMeta = PRIORITY_META[a.priority];
                return (
                  <li
                    key={a.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => void handleToggleTask(a)}
                          aria-label={done ? `Mark "${a.title}" to do` : `Complete "${a.title}"`}
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
                            done
                              ? "border-[var(--success)] bg-[var(--success)] text-white"
                              : "border-[var(--border-strong)] hover:border-[var(--accent)]"
                          )}
                        >
                          {done && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => openEditTask(a)}
                            className={cn(
                              "text-left text-sm font-medium hover:text-[var(--accent)] transition-colors cursor-pointer",
                              done && "line-through text-[var(--text-tertiary)]"
                            )}
                          >
                            {a.title}
                          </button>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-[var(--text-tertiary)]">
                            <span
                              className="inline-flex h-2 w-2 rounded-full"
                              style={{ backgroundColor: pMeta.color }}
                              title={`${pMeta.label} priority`}
                            />
                            {a.scheduledTime && (
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Clock className="h-3 w-3" />
                                {formatTimeDisplay(a.scheduledTime, settings.timeFormat ?? "12h")}
                              </span>
                            )}
                            <Badge variant={done ? "success" : "secondary"}>
                              {ACTIVITY_STATUS_META[a.status].label}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditTask(a)}
                          aria-label={`Edit "${a.title}"`}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-400/80 hover:text-red-400"
                          onClick={() => setDeleteTarget(a)}
                          aria-label={`Delete "${a.title}"`}
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {!compactMode && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 pt-1 border-t border-[var(--border-subtle)]/70">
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
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Habits due */}
        {dueHabits.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
              <Repeat className="h-3.5 w-3.5 text-[var(--success)]" />
              Habits due ({dueHabits.filter((h) => habitLogs.some((l) => l.habitId === h.id && l.date === dk && l.completed)).length}/{dueHabits.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dueHabits.map((h) => {
                const done = habitLogs.some(
                  (l) => l.habitId === h.id && l.date === dk && l.completed
                );
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => void handleToggleHabit(h.id, dk)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer",
                      done
                        ? "border-[var(--success)]/45 bg-[var(--success-soft)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
                        style={
                          done
                            ? { backgroundColor: h.color, borderColor: h.color, color: "#fff" }
                            : undefined
                        }
                      >
                        {done && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className={cn("truncate", done && "line-through text-[var(--text-tertiary)]")}>
                        {h.name}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Goal deadlines & milestones */}
        {(dayGoals.length > 0 || dayMs.length > 0) && (
          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Goals &amp; Steps
            </p>
            <ul className="space-y-1.5">
              {dayGoals.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Target className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="font-medium truncate">{g.name}</span>
                  </span>
                  <Badge variant="warning">Deadline</Badge>
                </li>
              ))}
              {dayMs.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => void handleToggleMilestone(m)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-left text-xs hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Flag className={cn("h-3.5 w-3.5 shrink-0", m.completed ? "text-[var(--success)]" : "text-[var(--accent)]")} />
                      <span className={cn("truncate", m.completed && "line-through text-[var(--text-tertiary)]")}>
                        {m.title}
                      </span>
                    </span>
                    <Badge variant={m.completed ? "success" : "accent"}>
                      {m.completed ? "Done" : "Step"}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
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
            <CalendarDays className="h-6 w-6 text-[var(--accent)]" />
            <span className="text-gradient">Calendar</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Tap any day to add, complete, edit, or move tasks and habits right here.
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

          <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
            <Button variant="ghost" size="icon-sm" onClick={stepPrev} aria-label="Previous">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-2.5 sm:px-3 text-xs font-medium min-w-[120px] sm:min-w-[132px] text-center">
              {view === "day"
                ? formatDisplayDate(cursorDate, { month: "short", day: "numeric", year: "numeric" })
                : `${monthFullLabel(viewMonth)} ${viewYear}`}
            </span>
            <Button variant="ghost" size="icon-sm" onClick={stepNext} aria-label="Next">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Button size="sm" onClick={() => openCreateTask(cursorDate)}>
            <Plus className="h-3.5 w-3.5" />
            Add a Task
          </Button>
        </div>
      </div>

      {/* MONTH VIEW — opens standalone Day Drawer on tap */}
      {view === "month" && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1"><Target className="h-3 w-3 text-amber-400" /> Goal deadline</span>
              <span className="inline-flex items-center gap-1"><Flag className="h-3 w-3 text-[var(--accent)]" /> Step / milestone</span>
              <span className="inline-flex items-center gap-1"><Repeat className="h-3 w-3 text-[var(--success)]" /> Habits due</span>
            </div>
          </CardHeader>
          <CardContent className="px-2.5 sm:px-6 pb-3 sm:pb-6">
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5 sm:mb-2 text-center text-[11px] font-medium text-[var(--text-tertiary)]">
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
                  return <div key={idx} className="min-h-[58px] sm:min-h-[104px] rounded-lg sm:rounded-xl bg-[var(--bg-secondary)]/40" />;
                }
                const dayActs = activities.filter((a) => a.date === dk);
                const dayMs = milestones.filter((m) => m.dueDate === dk);
                const dayGoals = goals.filter((g) => g.deadline === dk && g.status === "active");
                const dueHabitCount = habits.filter((h) => isHabitDueOnDate(h, dk)).length;
                const isToday = dk === todayKey;
                const isSelected = drawerOpen && drawerDate === dk;

                return (
                  <button
                    key={dk}
                    type="button"
                    onClick={() => openDay(dk)}
                    aria-label={`Open ${formatDisplayDate(dk)}`}
                    className={cn(
                      "flex flex-col justify-between text-left min-h-[58px] sm:min-h-[104px] rounded-lg sm:rounded-xl border p-1.5 sm:p-2 bg-[var(--bg-secondary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer",
                      isSelected
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/40"
                        : isToday
                          ? "border-[var(--accent)]"
                          : "border-[var(--border-subtle)]"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-0.5">
                      <span className={cn("text-xs font-mono font-medium", isToday && "text-[var(--accent)]")}>
                        {Number(dk.slice(8, 10))}
                      </span>
                      {dueHabitCount > 0 && (
                        <span className="hidden sm:inline text-[10px] font-mono text-[var(--success)]">
                          {dueHabitCount}h
                        </span>
                      )}
                    </div>

                    {/* Mobile dot indicators */}
                    <div className="flex sm:hidden flex-wrap items-center gap-0.5 pt-1">
                      {dayGoals.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
                      {dayMs.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
                      {dayActs.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-secondary)]" />}
                      {dueHabitCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />}
                    </div>

                    {/* Desktop event pills */}
                    <div className="hidden sm:block w-full space-y-1 my-1 overflow-hidden">
                      {dayGoals.slice(0, 1).map((g) => (
                        <div key={g.id} className="truncate rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-500 dark:text-amber-400">
                          {g.name}
                        </div>
                      ))}
                      {dayMs.slice(0, 1).map((m) => (
                        <div key={m.id} className="truncate rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] text-[var(--accent)]">
                          {m.title}
                        </div>
                      ))}
                      {dayActs.slice(0, 2).map((a) => (
                        <div
                          key={a.id}
                          className={cn(
                            "truncate rounded px-1.5 py-0.5 text-[10px]",
                            a.status === "completed"
                              ? "bg-[var(--success-soft)] text-[var(--success)]"
                              : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                          )}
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
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* WEEK VIEW — opens standalone Day Drawer on tap */}
      {view === "week" && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDates.map((dk) => {
            const dayActs = activities.filter((a) => a.date === dk);
            const dayMs = milestones.filter((m) => m.dueDate === dk);
            const dueHabits = habits.filter((h) => isHabitDueOnDate(h, dk));
            return (
              <Card
                key={dk}
                className={cn(
                  "cursor-pointer hover:border-[var(--border-strong)] transition-colors",
                  dk === todayKey && "border-[var(--accent)]"
                )}
                onClick={() => openDay(dk)}
              >
                <CardHeader className="p-3 pb-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openDay(dk);
                    }}
                    className="text-left hover:text-[var(--accent)] cursor-pointer"
                  >
                    <p className="text-[11px] uppercase text-[var(--text-tertiary)]">
                      {formatDisplayDate(dk, { weekday: "short" })}
                    </p>
                    <p className="text-base font-semibold font-mono">{dk.slice(8, 10)}</p>
                  </button>
                </CardHeader>
                <CardContent className="p-3 pt-1 space-y-1.5 text-[11px]">
                  {dayMs.map((m) => (
                    <div key={m.id} className="rounded bg-[var(--accent-soft)] px-2 py-1 text-[var(--accent)] truncate">
                      {m.title}
                    </div>
                  ))}
                  {dayActs.map((a) => (
                    <div
                      key={a.id}
                      className={cn(
                        "rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1 truncate",
                        a.status === "completed" && "line-through text-[var(--text-tertiary)]"
                      )}
                    >
                      {a.title}
                    </div>
                  ))}
                  {dueHabits.length > 0 && (
                    <p className="text-[11px] text-[var(--success)] pt-1">
                      {dueHabits.length} habit{dueHabits.length === 1 ? "" : "s"} due
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* STANDALONE DAY VIEW */}
      {view === "day" && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle>{formatDisplayDate(cursorDate)}</CardTitle>
              <CardDescription>
                Add, complete, edit, or move anything for this day without leaving Calendar.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/tracker?date=${cursorDate}`}>
                Open Task Board <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>{renderDayPanel(cursorDate, false)}</CardContent>
        </Card>
      )}

      {/* Standalone Slide-Over Day Drawer */}
      <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
          <DialogPrimitive.Content
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xl outline-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 sm:px-5 py-4">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-base font-semibold truncate">
                  {formatDisplayDate(drawerDate, { weekday: "short", month: "long", day: "numeric" })}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-[var(--text-tertiary)]">
                  {drawerDate === todayKey ? "Today" : drawerDate.slice(0, 4)}
                </DialogPrimitive.Description>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Previous day"
                  onClick={() => setDrawerDate((d) => addDaysToKey(d, -1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Next day"
                  onClick={() => setDrawerDate((d) => addDaysToKey(d, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <DialogPrimitive.Close
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Close day drawer"
                >
                  <X className="h-4 w-4" />
                </DialogPrimitive.Close>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4">
              {renderDayPanel(drawerDate, true)}
            </div>

            {/* Subtle Footer */}
            <div className="border-t border-[var(--border-subtle)] px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCursorDate(drawerDate);
                  setView("day");
                  setDrawerOpen(false);
                }}
              >
                Full Day View
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/tracker?date=${drawerDate}`}>
                  Task Board <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Add / Edit Task Modal — unified progressive disclosure */}
      <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTask ? "Edit / Reschedule Task" : "What needs to get done?"}</DialogTitle>
            <DialogDescription>
              Schedule, update details, or move this task to another day.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveTask(e)} className="space-y-4">
            <FormField label="Task title" htmlFor="cal-t" required>
              <Input
                id="cal-t"
                placeholder="e.g. Review weekly goals"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="When?" htmlFor="cal-date">
                <DatePicker
                  id="cal-date"
                  value={taskDate}
                  onChange={setTaskDate}
                  todayKey={todayKey}
                  dateFormat={settings.dateFormat}
                  weekStartDay={settings.weekStartDay}
                  label="Task date"
                />
              </FormField>
              <FormField label="Time" htmlFor="cal-time" optional>
                <TimePicker
                  id="cal-time"
                  value={taskTime}
                  onChange={setTaskTime}
                  timeFormat={settings.timeFormat ?? "12h"}
                  timezone={settings.timezone}
                  placeholder="Any time"
                  clearable
                />
              </FormField>
            </div>
            <FormField label="Priority">
              <PrioritySelector value={taskPriority} onChange={setTaskPriority} />
            </FormField>

            <FormDisclosure
              label="More details"
              summary="Optional — note, status, duration, goal & category"
              defaultOpen={Boolean(editingTask)}
            >
              <FormField label="Note" htmlFor="cal-d" optional>
                <Textarea
                  id="cal-d"
                  rows={2}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Progress">
                  <Select value={taskStatus} onValueChange={(v) => setTaskStatus(v as ActivityStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {ACTIVITY_STATUS_META[s].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Minutes" htmlFor="cal-dur" optional>
                  <Input
                    id="cal-dur"
                    type="number"
                    min="0"
                    placeholder="Optional"
                    value={taskDuration}
                    onChange={(e) => setTaskDuration(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Goal" optional>
                  <Select value={taskGoalId} onValueChange={setTaskGoalId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No goal</SelectItem>
                      {goals.map((g) => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Category" optional>
                  <Select value={taskCategoryId} onValueChange={setTaskCategoryId}>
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
            </FormDisclosure>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setTaskDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={taskSaving}>
                {taskSaving ? "Saving..." : editingTask ? "Save changes" : "Add task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes &ldquo;{deleteTarget?.title}&rdquo;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDeleteTask()}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
