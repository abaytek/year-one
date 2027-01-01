"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Circle,
  CircleDashed,
  SkipForward,
  Pencil,
  Trash2,
  Clock,
  Coffee,
  CopyPlus,
  Repeat,
  SlidersHorizontal,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  batchDeleteActivities,
  batchSaveActivities,
  createRepeatingActivities,
  deleteActivity,
  isScheduledRestDay,
  saveActivity,
  saveDailyEntry,
} from "@/lib/services/daily.service";
import { saveTemplate } from "@/lib/services/settings.service";
import { ACTIVITY_STATUS_META, PRIORITY_META } from "@/lib/constants";
import type {
  Activity,
  ActivityStatus,
  PriorityLevel,
  RepeatFrequency,
} from "@/lib/types";
import {
  addDaysToKey,
  cn,
  formatDateWithPreference,
  formatDisplayDate,
  formatShortDate,
  formatTimeDisplay,
  generateId,
  getWeekDates,
  monthFullLabel,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  CelebrationBurst,
  CircularProgress,
} from "@/components/ui/motion-primitives";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { TaskBoardCanvas } from "@/components/tracker/task-board-canvas";
import { TrackerToolbar } from "@/components/tracker/tracker-toolbar";
import {
  DEFAULT_TRACKER_FILTERS,
  filterActivities,
  nextSortOrderForDate,
  sortActivities,
  type BoardLaneStatus,
  type TrackerDensity,
  type TrackerFilters,
  type TrackerSortOption,
} from "@/components/tracker/tracker-types";
import { toast } from "sonner";

const STATUS_CYCLE: ActivityStatus[] = ["not_started", "in_progress", "completed", "skipped"];
const DENSITY_STORAGE_KEY = "yearone_tracker_density";
const LIST_INITIAL_LIMIT = 24;

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("yearone-density-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("yearone-density-change", callback);
  };
}

function getDensitySnapshot(): TrackerDensity {
  try {
    const val = window.localStorage.getItem(DENSITY_STORAGE_KEY);
    if (val === "comfortable" || val === "compact" || val === "list") return val;
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return "comfortable";
}

function getDensityServerSnapshot(): TrackerDensity {
  return "comfortable";
}

export function DailyTrackerClient() {
  const { user } = useAuth();
  const {
    settings,
    categories,
    goals,
    activities,
    dailyEntries,
    templates,
    todayKey,
    refreshActivities,
    refreshMeta,
    upsertActivityLocal,
    upsertActivitiesBatchLocal,
    removeActivityLocal,
    removeActivitiesBatchLocal,
    replaceActivitiesLocal,
  } = useData();
  const searchParams = useSearchParams();
  const router = useRouter();

  const paramDate = searchParams.get("date");
  const selectedDate =
    paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : todayKey;

  const [view, setView] = React.useState<"day" | "week" | "month">("day");
  const [quickTitle, setQuickTitle] = React.useState("");
  const [filters, setFilters] = React.useState<TrackerFilters>(DEFAULT_TRACKER_FILTERS);
  const [sortBy, setSortBy] = React.useState<TrackerSortOption>("custom");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [listLimit, setListLimit] = React.useState(LIST_INITIAL_LIMIT);
  const [savingCount, setSavingCount] = React.useState(0);
  const [celebrateKey, setCelebrateKey] = React.useState(0);

  const density = React.useSyncExternalStore(
    subscribeStorage,
    getDensitySnapshot,
    getDensityServerSnapshot
  );

  const handleDensityChange = React.useCallback((next: TrackerDensity) => {
    try {
      window.localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event("yearone-density-change"));
  }, []);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Activity | null>(null);
  const [templateDialogOpen, setTemplateDialogOpen] = React.useState(false);
  const [tplName, setTplName] = React.useState("");

  // Form state
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [goalId, setGoalId] = React.useState("none");
  const [categoryId, setCategoryId] = React.useState("none");
  const [activityType, setActivityType] = React.useState("none");
  const [date, setDate] = React.useState(selectedDate);
  const [scheduledTime, setScheduledTime] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState("30");
  const [priority, setPriority] = React.useState<PriorityLevel>("medium");
  const [weight, setWeight] = React.useState("1");
  const [status, setStatus] = React.useState<ActivityStatus>("not_started");
  const [repeat, setRepeat] = React.useState<RepeatFrequency>("none");
  const [notes, setNotes] = React.useState("");

  // Keep latest activities in a ref for race-safe rollback on rapid consecutive updates
  const activitiesRef = React.useRef(activities);
  React.useEffect(() => {
    activitiesRef.current = activities;
  }, [activities]);

  const mutationSeqRef = React.useRef(0);
  const quickInputRef = React.useRef<HTMLInputElement>(null);

  const beginSaving = React.useCallback(() => {
    setSavingCount((c) => c + 1);
  }, []);
  const endSaving = React.useCallback(() => {
    setSavingCount((c) => Math.max(0, c - 1));
  }, []);

  const navigateDate = React.useCallback(
    (next: string) => {
      setSelectedIds(new Set());
      setListLimit(LIST_INITIAL_LIMIT);
      router.replace(`/tracker?date=${next}`, { scroll: false });
    },
    [router]
  );

  // Precompute goal and category maps once (avoid repeated .find() per card)
  const goalMap = React.useMemo(
    () => new Map(goals.map((g) => [g.id, g])),
    [goals]
  );
  const categoryMap = React.useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const dayEntry = React.useMemo(
    () => dailyEntries.find((e) => e.date === selectedDate),
    [dailyEntries, selectedDate]
  );

  const isRestDay = isScheduledRestDay(
    selectedDate,
    settings.restDays,
    settings.restWeekdays,
    dayEntry?.isRestDay
  );

  const dayActivities = React.useMemo(
    () =>
      sortActivities(
        activities.filter((a) => a.date === selectedDate),
        "custom"
      ),
    [activities, selectedDate]
  );

  const filteredDayActivities = React.useMemo(() => {
    const filtered = filterActivities(dayActivities, filters, goalMap, categoryMap);
    return sortActivities(filtered, sortBy);
  }, [dayActivities, filters, goalMap, categoryMap, sortBy]);

  const dayStats = React.useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let todo = 0;
    let skipped = 0;
    for (const a of dayActivities) {
      if (a.status === "completed") completed += 1;
      else if (a.status === "in_progress") inProgress += 1;
      else if (a.status === "skipped") skipped += 1;
      else todo += 1;
    }
    const total = dayActivities.length;
    const countable = total - skipped;
    const pct = countable > 0 ? Math.round((completed / countable) * 100) : 0;
    return { completed, inProgress, todo, skipped, total, countable, pct };
  }, [dayActivities]);

  const weekDates = React.useMemo(
    () => getWeekDates(selectedDate, settings.weekStartDay),
    [selectedDate, settings.weekStartDay]
  );

  const monthPrefix = selectedDate.slice(0, 7);
  const monthActivities = React.useMemo(
    () =>
      sortActivities(
        activities.filter((a) => a.date.startsWith(monthPrefix)),
        sortBy
      ),
    [activities, monthPrefix, sortBy]
  );

  const maybeCelebrate = React.useCallback(
    (nextDayList: Activity[]) => {
      const countable = nextDayList.filter((a) => a.status !== "skipped");
      if (
        countable.length > 0 &&
        countable.every((a) => a.status === "completed") &&
        dayStats.pct < 100
      ) {
        setCelebrateKey((k) => k + 1);
        toast.success("All tasks completed for the day!");
      }
    },
    [dayStats.pct]
  );

  const openCreate = React.useCallback(
    (
      targetDate: string = selectedDate,
      options?: { initialTitle?: string; initialStatus?: BoardLaneStatus }
    ) => {
      setEditing(null);
      setTitle(options?.initialTitle ?? "");
      setDescription("");
      setGoalId("none");
      setCategoryId("none");
      setActivityType("none");
      setDate(targetDate);
      setScheduledTime("");
      setDurationMinutes("30");
      setPriority("medium");
      setWeight("1");
      setStatus(options?.initialStatus ?? "not_started");
      setRepeat("none");
      setNotes("");
      setDialogOpen(true);
    },
    [selectedDate]
  );

  const openEdit = React.useCallback((a: Activity) => {
    setEditing(a);
    setTitle(a.title);
    setDescription(a.description || "");
    setGoalId(a.goalId || "none");
    setCategoryId(a.categoryId || "none");
    setActivityType(a.activityType || "none");
    setDate(a.date);
    setScheduledTime(a.scheduledTime || "");
    setDurationMinutes(String(a.durationMinutes || 0));
    setPriority(a.priority);
    setWeight(String(a.weight || 1));
    setStatus(a.status);
    setRepeat(a.repeat || "none");
    setNotes(a.notes || "");
    setDialogOpen(true);
  }, []);

  /**
   * Race-safe optimistic persistence helper.
   * Restores the exact snapshot if this is still the latest mutation;
   * otherwise resyncs from Supabase to avoid clobbering concurrent changes.
   */
  const runOptimisticBatch = React.useCallback(
    async (
      applyLocal: () => void,
      persist: () => Promise<void>,
      errorMessage: string
    ): Promise<boolean> => {
      const seq = ++mutationSeqRef.current;
      const snapshot = activitiesRef.current;
      applyLocal();
      beginSaving();
      try {
        await persist();
        return true;
      } catch (err) {
        console.error(errorMessage, err);
        if (mutationSeqRef.current === seq) {
          replaceActivitiesLocal(snapshot);
        } else {
          await refreshActivities().catch(() => {});
        }
        toast.error(errorMessage);
        return false;
      } finally {
        endSaving();
      }
    },
    [beginSaving, endSaving, refreshActivities, replaceActivitiesLocal]
  );

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !quickTitle.trim()) return;
    const trimmed = quickTitle.trim();
    const now = new Date().toISOString();
    const tempId = generateId("act");
    const sortOrder = nextSortOrderForDate(dayActivities);

    const optimistic: Activity = {
      id: tempId,
      title: trimmed,
      description: "",
      goalId: "",
      categoryId: "",
      activityType: "",
      date: selectedDate,
      scheduledTime: "",
      durationMinutes: 0,
      priority: "medium",
      weight: 1,
      status: "not_started",
      repeat: "none",
      sortOrder,
      notes: "",
      createdAt: now,
      updatedAt: now,
    };

    setQuickTitle("");
    quickInputRef.current?.focus();

    await runOptimisticBatch(
      () => upsertActivityLocal(optimistic),
      async () => {
        await saveActivity(user.uid, {
          id: tempId,
          title: trimmed,
          date: selectedDate,
          priority: "medium",
          weight: 1,
          status: "not_started",
          repeat: "none",
          sortOrder,
          createdAt: now,
        });
      },
      "Could not save task. Please try again."
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    const targetDayTasks = activities.filter((a) => a.date === date);
    const payload = {
      title,
      description,
      goalId: goalId === "none" ? "" : goalId,
      categoryId: categoryId === "none" ? "" : categoryId,
      activityType: activityType === "none" ? "" : activityType,
      date,
      scheduledTime,
      durationMinutes: Number(durationMinutes) || 0,
      priority,
      weight: Number(weight) || 1,
      status,
      repeat,
      sortOrder: editing?.sortOrder ?? nextSortOrderForDate(targetDayTasks),
      notes,
    };

    setDialogOpen(false);
    beginSaving();
    try {
      if (editing) {
        const updated = await saveActivity(user.uid, {
          ...payload,
          id: editing.id,
          createdAt: editing.createdAt,
        });
        upsertActivityLocal(updated);
        toast.success("Activity updated");
      } else if (repeat !== "none") {
        await createRepeatingActivities(user.uid, payload, 7);
        await refreshActivities();
        toast.success(`Scheduled ${repeat} for 7 occurrences`);
      } else {
        const created = await saveActivity(user.uid, payload);
        upsertActivityLocal(created);
        toast.success("Activity scheduled");
      }
    } catch (err) {
      console.error("Failed saving activity", err);
      toast.error("Failed to save activity. Please try again.");
    } finally {
      endSaving();
    }
  };

  const handleStatusChange = React.useCallback(
    (task: Activity, nextStatus: ActivityStatus) => {
      if (!user || task.status === nextStatus) return;
      const now = new Date().toISOString();
      const updated: Activity = {
        ...task,
        status: nextStatus,
        completedAt:
          nextStatus === "completed" ? task.completedAt ?? now : undefined,
        updatedAt: now,
      };

      const simulatedDay = dayActivities.map((a) =>
        a.id === task.id ? updated : a
      );

      void runOptimisticBatch(
        () => upsertActivityLocal(updated),
        () => batchSaveActivities(user.uid, [updated]),
        "Failed to update task status. Changes reverted."
      ).then((ok) => {
        if (ok && nextStatus === "completed") {
          maybeCelebrate(simulatedDay);
        }
      });
    },
    [dayActivities, maybeCelebrate, runOptimisticBatch, upsertActivityLocal, user]
  );

  const handleCycleStatus = React.useCallback(
    (a: Activity) => {
      const next =
        STATUS_CYCLE[(STATUS_CYCLE.indexOf(a.status) + 1) % STATUS_CYCLE.length];
      handleStatusChange(a, next);
    },
    [handleStatusChange]
  );

  const handleBoardCommit = React.useCallback(
    ({
      updates,
      movedTask,
      targetStatus,
      reorderedWithinLane,
    }: {
      updates: Activity[];
      movedTask: Activity;
      targetStatus: BoardLaneStatus;
      reorderedWithinLane: boolean;
    }) => {
      if (!user || updates.length === 0) return;

      // Switch to custom sort if the user drags to reorder inside a lane so their order stays visible
      if (reorderedWithinLane && sortBy !== "custom") {
        setSortBy("custom");
        toast.info("Switched sort to Custom order");
      }

      const updateMap = new Map(updates.map((u) => [u.id, u]));
      const simulatedDay = dayActivities.map((a) => updateMap.get(a.id) ?? a);

      void runOptimisticBatch(
        () => upsertActivitiesBatchLocal(updates),
        () => batchSaveActivities(user.uid, updates),
        "Failed to save task order. Changes reverted."
      ).then((ok) => {
        if (!ok || reorderedWithinLane) return;
        if (targetStatus === "completed") {
          maybeCelebrate(simulatedDay);
        } else {
          toast.success(
            `Moved "${movedTask.title}" to ${ACTIVITY_STATUS_META[targetStatus].label}`
          );
        }
      });
    },
    [
      dayActivities,
      maybeCelebrate,
      runOptimisticBatch,
      sortBy,
      upsertActivitiesBatchLocal,
      user,
    ]
  );

  const handleDelete = React.useCallback(
    (task: Activity) => {
      if (!user) return;
      setSelectedIds((prev) => {
        if (!prev.has(task.id)) return prev;
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
      void runOptimisticBatch(
        () => removeActivityLocal(task.id),
        () => deleteActivity(user.uid, task.id),
        "Could not delete activity. Changes reverted."
      ).then((ok) => {
        if (ok) toast.success("Activity deleted");
      });
    },
    [removeActivityLocal, runOptimisticBatch, user]
  );

  // Selection helpers
  const handleToggleSelect = React.useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectAllVisible = React.useCallback(() => {
    setSelectedIds(new Set(filteredDayActivities.map((a) => a.id)));
  }, [filteredDayActivities]);

  const handleClearSelection = React.useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  // Only keep selection IDs that still exist in today's filtered list
  const effectiveSelectedIds = React.useMemo(() => {
    if (selectedIds.size === 0) return selectedIds;
    const valid = new Set(dayActivities.map((a) => a.id));
    const cleaned = new Set<string>();
    for (const id of selectedIds) {
      if (valid.has(id)) cleaned.add(id);
    }
    return cleaned;
  }, [dayActivities, selectedIds]);

  const handleBulkStatus = React.useCallback(
    (nextStatus: ActivityStatus) => {
      if (!user || effectiveSelectedIds.size === 0) return;
      const now = new Date().toISOString();
      const updates: Activity[] = dayActivities
        .filter((a) => effectiveSelectedIds.has(a.id) && a.status !== nextStatus)
        .map((a) => ({
          ...a,
          status: nextStatus,
          completedAt:
            nextStatus === "completed" ? a.completedAt ?? now : undefined,
          updatedAt: now,
        }));
      if (updates.length === 0) return;

      const updateMap = new Map(updates.map((u) => [u.id, u]));
      const simulatedDay = dayActivities.map((a) => updateMap.get(a.id) ?? a);
      setSelectedIds(new Set());

      void runOptimisticBatch(
        () => upsertActivitiesBatchLocal(updates),
        () => batchSaveActivities(user.uid, updates),
        "Bulk status update failed. Changes reverted."
      ).then((ok) => {
        if (!ok) return;
        if (nextStatus === "completed") {
          maybeCelebrate(simulatedDay);
        } else {
          toast.success(
            `Updated ${updates.length} ${updates.length === 1 ? "task" : "tasks"}`
          );
        }
      });
    },
    [
      dayActivities,
      effectiveSelectedIds,
      maybeCelebrate,
      runOptimisticBatch,
      upsertActivitiesBatchLocal,
      user,
    ]
  );

  const handleBulkPriority = React.useCallback(
    (nextPriority: PriorityLevel) => {
      if (!user || effectiveSelectedIds.size === 0) return;
      const now = new Date().toISOString();
      const updates: Activity[] = dayActivities
        .filter((a) => effectiveSelectedIds.has(a.id) && a.priority !== nextPriority)
        .map((a) => ({ ...a, priority: nextPriority, updatedAt: now }));
      if (updates.length === 0) return;

      setSelectedIds(new Set());
      void runOptimisticBatch(
        () => upsertActivitiesBatchLocal(updates),
        () => batchSaveActivities(user.uid, updates),
        "Bulk priority update failed. Changes reverted."
      ).then((ok) => {
        if (ok) {
          toast.success(
            `Set ${updates.length} ${updates.length === 1 ? "task" : "tasks"} to ${PRIORITY_META[nextPriority].label}`
          );
        }
      });
    },
    [dayActivities, effectiveSelectedIds, runOptimisticBatch, upsertActivitiesBatchLocal, user]
  );

  const handleBulkDelete = React.useCallback(() => {
    if (!user || effectiveSelectedIds.size === 0) return;
    const ids = Array.from(effectiveSelectedIds);
    setSelectedIds(new Set());
    void runOptimisticBatch(
      () => removeActivitiesBatchLocal(ids),
      () => batchDeleteActivities(user.uid, ids),
      "Bulk delete failed. Changes reverted."
    ).then((ok) => {
      if (ok) {
        toast.success(`Deleted ${ids.length} ${ids.length === 1 ? "task" : "tasks"}`);
      }
    });
  }, [effectiveSelectedIds, removeActivitiesBatchLocal, runOptimisticBatch, user]);

  const handleToggleRestDay = async () => {
    if (!user) return;
    beginSaving();
    try {
      await saveDailyEntry(user.uid, {
        date: selectedDate,
        isRestDay: !isRestDay,
        dailyTarget: dayEntry?.dailyTarget ?? settings.scoring.dailyActivityTarget,
        completedCount: dayEntry?.completedCount ?? dayStats.completed,
        totalCount: dayEntry?.totalCount ?? dayStats.total,
        skippedCount: dayEntry?.skippedCount ?? dayStats.skipped,
        score: dayEntry?.score ?? 0,
        completionPercent: dayEntry?.completionPercent ?? dayStats.pct,
        intensityLevel: dayEntry?.intensityLevel ?? 0,
        priorities: dayEntry?.priorities ?? [],
        notes: dayEntry?.notes ?? "",
        createdAt: dayEntry?.createdAt,
      });
      await refreshActivities();
      toast.success(
        !isRestDay ? "Marked as rest day (streak protected)" : "Rest day removed"
      );
    } catch (err) {
      console.error("Failed toggling rest day", err);
      toast.error("Could not update rest day.");
    } finally {
      endSaving();
    }
  };

  const handleSaveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !tplName.trim() || dayActivities.length === 0) return;
    beginSaving();
    try {
      await saveTemplate(user.uid, {
        name: tplName.trim(),
        items: dayActivities.map((a) => ({
          title: a.title,
          goalId: a.goalId,
          categoryId: a.categoryId,
          activityType: a.activityType,
          scheduledTime: a.scheduledTime,
          durationMinutes: a.durationMinutes,
          priority: a.priority,
          weight: a.weight,
        })),
      });
      await refreshMeta();
      setTplName("");
      setTemplateDialogOpen(false);
      toast.success("Daily template saved");
    } catch (err) {
      console.error("Failed saving template", err);
      toast.error("Could not save template.");
    } finally {
      endSaving();
    }
  };

  const handleApplyTemplate = async (templateId: string) => {
    if (!user) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    const now = new Date().toISOString();
    const baseOrder = nextSortOrderForDate(dayActivities);
    const created: Activity[] = tpl.items.map((item, idx) => ({
      id: generateId("act"),
      title: item.title,
      description: "",
      goalId: item.goalId || "",
      categoryId: item.categoryId || "",
      activityType: item.activityType || "",
      date: selectedDate,
      scheduledTime: item.scheduledTime || "",
      durationMinutes: Number(item.durationMinutes) || 0,
      priority: item.priority || "medium",
      weight: Number(item.weight) || 1,
      status: "not_started",
      repeat: "none",
      sortOrder: Math.min(baseOrder + idx * 10, 1000000),
      notes: "",
      createdAt: now,
      updatedAt: now,
    }));

    const ok = await runOptimisticBatch(
      () => upsertActivitiesBatchLocal(created),
      () => batchSaveActivities(user.uid, created),
      `Could not apply "${tpl.name}".`
    );
    if (ok) toast.success(`Applied "${tpl.name}"`);
  };

  const renderActivityRow = (a: Activity) => {
    const goal = a.goalId ? goalMap.get(a.goalId) : undefined;
    const cat = a.categoryId ? categoryMap.get(a.categoryId) : undefined;
    const isSelected = effectiveSelectedIds.has(a.id);
    const StatusIcon =
      a.status === "completed"
        ? Check
        : a.status === "in_progress"
          ? CircleDashed
          : a.status === "skipped"
            ? SkipForward
            : Circle;

    return (
      <div
        key={a.id}
        className={cn(
          "flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)] transition-colors",
          isSelected && "border-[var(--accent)]/60 bg-[var(--accent-soft)]/30",
          density === "list" ? "px-3 py-1.5" : density === "compact" ? "px-3 py-2" : "px-3.5 py-2.5"
        )}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          {view === "day" && (
            <button
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              aria-label={`Select "${a.title}"`}
              onClick={() => handleToggleSelect(a.id)}
              className={cn(
                "flex h-4 w-4 mt-1 sm:mt-0 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer",
                isSelected
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-strong)] hover:border-[var(--accent)]"
              )}
            >
              {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCycleStatus(a)}
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
              a.status === "completed"
                ? "border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)]"
                : a.status === "in_progress"
                  ? "border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]"
                  : a.status === "skipped"
                    ? "border-[var(--border-subtle)] text-[var(--text-tertiary)]"
                    : "border-[var(--border-strong)] text-transparent hover:border-[var(--accent)]"
            )}
            title="Cycle status"
          >
            <StatusIcon className="h-3.5 w-3.5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openEdit(a)}
                className={cn(
                  "text-left text-xs font-medium hover:text-[var(--accent)] transition-colors cursor-pointer",
                  (a.status === "completed" || a.status === "skipped") &&
                    "line-through text-[var(--text-tertiary)]"
                )}
              >
                {a.title}
              </button>
              {a.repeat !== "none" && (
                <Repeat className="h-3 w-3 text-[var(--accent)]/80" />
              )}
            </div>
            <div className="flex items-center gap-2 mt-1 sm:mt-0.5 flex-wrap text-xs sm:text-[11px] text-[var(--text-tertiary)]">
              {a.scheduledTime && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-2.5 w-2.5" />
                  {formatTimeDisplay(a.scheduledTime, settings.timeFormat ?? "12h")}
                </span>
              )}
              {goal && (
                <Badge variant="accent" className="text-[11px] sm:text-[10px] py-0 max-w-[140px] truncate">
                  {goal.name}
                </Badge>
              )}
              {cat && (
                <span className="inline-flex items-center gap-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  {cat.name}
                </span>
              )}
              {a.activityType && <span>{a.activityType}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pl-9 sm:pl-0 w-full sm:w-auto shrink-0">
          <Badge variant={PRIORITY_META[a.priority].badge} className="hidden md:inline-flex">
            {PRIORITY_META[a.priority].label}
          </Badge>
          <Select
            value={a.status}
            onValueChange={(val) => handleStatusChange(a, val as ActivityStatus)}
          >
            <SelectTrigger className="h-9 sm:h-8 flex-1 sm:flex-none sm:w-[126px] text-xs sm:text-[11px] px-2.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_CYCLE.map((s) => (
                <SelectItem key={s} value={s}>
                  {ACTIVITY_STATUS_META[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon-sm"
            className="h-9 w-9 sm:h-8 sm:w-8 shrink-0"
            onClick={() => openEdit(a)}
            title="Edit / Reschedule"
            aria-label={`Edit or reschedule "${a.title}"`}
          >
            <Pencil className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="h-9 w-9 sm:h-8 sm:w-8 shrink-0 text-red-400/70 hover:text-red-400"
            onClick={() => handleDelete(a)}
            title="Delete"
            aria-label={`Delete "${a.title}"`}
          >
            <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </Button>
        </div>
      </div>
    );
  };

  const shownListActivities = filteredDayActivities.slice(0, listLimit);
  const remainingListCount = filteredDayActivities.length - shownListActivities.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <CelebrationBurst triggerKey={celebrateKey} />

      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-semibold tracking-tight text-gradient">
              Daily Tracker
            </h1>
            {savingCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                Saving
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Organize, drag, prioritize, and complete daily execution linked to your goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-9 w-9 rounded-lg"
              onClick={() => navigateDate(addDaysToKey(selectedDate, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="w-[162px] sm:w-[186px]">
              <DatePicker
                value={selectedDate}
                onChange={(dk) => dk && navigateDate(dk)}
                todayKey={todayKey}
                dateFormat={settings.dateFormat}
                weekStartDay={settings.weekStartDay}
                size="sm"
                label="Choose tracker date"
                className="border-transparent bg-transparent hover:bg-[var(--bg-elevated)]/70"
              />
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-9 w-9 rounded-lg"
              onClick={() => navigateDate(addDaysToKey(selectedDate, 1))}
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          {selectedDate !== todayKey && (
            <Button variant="secondary" size="sm" onClick={() => navigateDate(todayKey)}>
              Today
            </Button>
          )}
          <Button
            variant={isRestDay ? "default" : "secondary"}
            size="sm"
            onClick={() => void handleToggleRestDay()}
          >
            <Coffee className="h-3.5 w-3.5" />
            {isRestDay ? "Rest Day" : "Mark Rest"}
          </Button>
          <Button size="sm" onClick={() => openCreate()}>
            <Plus className="h-3.5 w-3.5" />
            Add Activity
          </Button>
        </div>
      </div>

      {/* View Switcher + Templates */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            <TabsTrigger value="day">Day</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          {templates.length > 0 && (
            <Select onValueChange={(id) => void handleApplyTemplate(id)}>
              <SelectTrigger className="h-9 w-44 rounded-[10px] text-xs">
                <SelectValue placeholder="Apply template..." />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {dayActivities.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-[10px]"
              onClick={() => setTemplateDialogOpen(true)}
            >
              <CopyPlus className="h-3.5 w-3.5" />
              Save Template
            </Button>
          )}
        </div>
      </div>

      {/* Daily Progress Strip */}
      {view === "day" && (
        <div className="rounded-2xl border border-[var(--border-subtle)] card-gradient-blue gradient-border p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {formatDisplayDate(selectedDate)}
                </h2>
                {isRestDay && <Badge variant="accent">Rest Day</Badge>}
                {dayStats.countable > 0 && dayStats.pct === 100 && (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    All done
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                <span className="font-mono tabular-nums">
                  <strong className="text-[var(--text-primary)]">{dayStats.completed}</strong>
                  /{dayStats.countable} completed
                </span>
                <span className="font-mono tabular-nums text-[var(--accent)]">
                  {dayStats.inProgress} active
                </span>
                <span className="font-mono tabular-nums text-[var(--text-tertiary)]">
                  {dayStats.todo} to do
                </span>
                {dayStats.skipped > 0 && (
                  <span className="font-mono tabular-nums text-[var(--text-tertiary)]">
                    {dayStats.skipped} skipped
                  </span>
                )}
              </div>

              <Progress
                value={dayStats.pct}
                variant={dayStats.pct === 100 && dayStats.countable > 0 ? "success" : "brand"}
                className="h-2 max-w-xl"
              />
            </div>

            <CircularProgress
              value={dayStats.pct}
              size={64}
              strokeWidth={5}
              id="tracker-day-ring"
            />
          </div>
        </div>
      )}

      {/* Quick Add Row (optimistic) */}
      {view === "day" && (
        <form onSubmit={(e) => void handleQuickAdd(e)} className="flex gap-2">
          <div className="relative flex-1">
            <Input
              ref={quickInputRef}
              placeholder={`Quick add a task for ${formatShortDate(selectedDate)} and press Enter...`}
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              className="h-11 rounded-[12px] pr-24 bg-[var(--bg-card)]"
            />
            {quickTitle.trim() && (
              <button
                type="button"
                onClick={() => {
                  const initial = quickTitle.trim();
                  setQuickTitle("");
                  openCreate(selectedDate, { initialTitle: initial });
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                title="Open full task details"
              >
                <SlidersHorizontal className="h-3 w-3" />
                Details
              </button>
            )}
          </div>
          <Button
            type="submit"
            disabled={!quickTitle.trim()}
            className="h-11 px-4 rounded-[12px]"
          >
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </form>
      )}

      {/* Search, Filters, Sorting, Density & Contextual Bulk Actions */}
      {view === "day" && (
        <TrackerToolbar
          filters={filters}
          onFiltersChange={setFilters}
          sortBy={sortBy}
          onSortChange={setSortBy}
          density={density}
          onDensityChange={handleDensityChange}
          goals={goals}
          categories={categories}
          visibleCount={filteredDayActivities.length}
          totalCount={dayActivities.length}
          selectedCount={effectiveSelectedIds.size}
          onSelectAllVisible={handleSelectAllVisible}
          onClearSelection={handleClearSelection}
          onBulkStatus={handleBulkStatus}
          onBulkPriority={handleBulkPriority}
          onBulkDelete={handleBulkDelete}
          isBulkBusy={savingCount > 0}
        />
      )}

      {/* Drag-and-Drop Task Canvas */}
      {view === "day" && (
        <TaskBoardCanvas
          activities={filteredDayActivities}
          allDayActivities={dayActivities}
          goalMap={goalMap}
          categoryMap={categoryMap}
          timeFormat={settings.timeFormat ?? "12h"}
          density={density}
          isSaving={savingCount > 0}
          selectedIds={effectiveSelectedIds}
          onToggleSelect={handleToggleSelect}
          onBoardCommit={handleBoardCommit}
          onStatusChange={handleStatusChange}
          onEdit={openEdit}
          onDelete={handleDelete}
          onQuickAdd={(initialStatus) =>
            openCreate(selectedDate, { initialStatus })
          }
        />
      )}

      {/* DAY VIEW Detailed List */}
      {view === "day" && (
        <Card className="surface-sheen">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
            <div className="space-y-0.5">
              <CardTitle className="text-sm">All Tasks for {formatShortDate(selectedDate)}</CardTitle>
              <CardDescription className="font-mono text-[11px] tabular-nums">
                {filteredDayActivities.length === dayActivities.length
                  ? `${dayActivities.length} total`
                  : `${filteredDayActivities.length} matching of ${dayActivities.length}`}
              </CardDescription>
            </div>
            <Button variant="secondary" size="sm" onClick={() => openCreate()}>
              <Plus className="h-3.5 w-3.5" />
              New
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {dayActivities.length === 0 ? (
              <EmptyState
                icon={Plus}
                title={isRestDay ? "Enjoy your rest day" : "No activities planned"}
                description={
                  isRestDay
                    ? "Your streak is protected today."
                    : "Use Quick Add above, apply a template, or add a detailed activity."
                }
                action={
                  <Button size="sm" onClick={() => openCreate()}>
                    Add Activity
                  </Button>
                }
              />
            ) : filteredDayActivities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-8 text-center space-y-2">
                <p className="text-xs text-[var(--text-secondary)]">
                  No tasks match your current search or filters.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(DEFAULT_TRACKER_FILTERS)}
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <>
                {shownListActivities.map(renderActivityRow)}
                {remainingListCount > 0 && (
                  <div className="flex items-center justify-center gap-4 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setListLimit((l) => l + LIST_INITIAL_LIMIT)}
                    >
                      Load more ({remainingListCount} remaining)
                    </Button>
                    <button
                      type="button"
                      onClick={() => setListLimit(filteredDayActivities.length)}
                      className="text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Show all
                    </button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDates.map((d) => {
            const list = sortActivities(
              activities.filter((a) => a.date === d),
              "custom"
            );
            const active = d === selectedDate;
            const doneCount = list.filter((a) => a.status === "completed").length;
            return (
              <Card
                key={d}
                className={cn(
                  "min-h-[200px] transition-colors",
                  active && "border-[var(--accent)] card-gradient-blue"
                )}
              >
                <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      navigateDate(d);
                      setView("day");
                    }}
                    className="text-left cursor-pointer group"
                  >
                    <p className="text-[10px] uppercase text-[var(--text-tertiary)] group-hover:text-[var(--accent)]">
                      {formatDisplayDate(d, { weekday: "short" })}
                    </p>
                    <p className="text-sm font-semibold font-mono tabular-nums">
                      {d.slice(8, 10)}
                    </p>
                  </button>
                  <div className="flex items-center gap-1">
                    {list.length > 0 && (
                      <span className="font-mono text-[10px] text-[var(--text-tertiary)] tabular-nums">
                        {doneCount}/{list.length}
                      </span>
                    )}
                    <Button variant="ghost" size="icon-sm" onClick={() => openCreate(d)}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-1 space-y-1.5">
                  {list.length === 0 ? (
                    <p className="text-[10px] text-[var(--text-tertiary)]">—</p>
                  ) : (
                    list.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => handleCycleStatus(a)}
                        title={a.title}
                        className={cn(
                          "w-full truncate rounded-lg border px-2 py-1 text-left text-[11px] cursor-pointer transition-colors",
                          a.status === "completed"
                            ? "border-[var(--success)]/35 bg-[var(--success-soft)] line-through text-[var(--text-tertiary)]"
                            : a.status === "in_progress"
                              ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--text-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        {a.title}
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {view === "month" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {monthFullLabel(Number(selectedDate.slice(5, 7)) - 1)}{" "}
              {selectedDate.slice(0, 4)}
            </CardTitle>
            <CardDescription className="font-mono tabular-nums">
              {monthActivities.length} scheduled activities this month.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {monthActivities.length === 0 ? (
              <p className="text-xs text-[var(--text-tertiary)] py-8 text-center">
                No activities recorded this month yet.
              </p>
            ) : (
              monthActivities.map((a) => (
                <div key={a.id} className="space-y-1">
                  <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                    {formatDateWithPreference(a.date, settings.dateFormat)}
                  </p>
                  {renderActivityRow(a)}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Activity Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit / Reschedule Activity" : "New Activity"}</DialogTitle>
            <DialogDescription>Associate with any goal, category, or repeat schedule.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="at">Title</Label>
              <Input id="at" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad">Description</Label>
              <Textarea id="ad" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Goal</Label>
                <Select value={goalId} onValueChange={setGoalId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No goal</SelectItem>
                    {goals.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Clean Schedule Section */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/55 p-3.5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                Schedule
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="adate">Date</Label>
                  <DatePicker
                    id="adate"
                    value={date}
                    onChange={setDate}
                    todayKey={todayKey}
                    dateFormat={settings.dateFormat}
                    weekStartDay={settings.weekStartDay}
                    label="Activity date"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="atime">
                    Start time{" "}
                    <span className="text-[var(--text-tertiary)] font-normal">(optional)</span>
                  </Label>
                  <TimePicker
                    id="atime"
                    value={scheduledTime}
                    onChange={setScheduledTime}
                    timeFormat={settings.timeFormat ?? "12h"}
                    timezone={settings.timezone}
                    placeholder="No specific time"
                    clearable
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="adur">Duration (minutes)</Label>
                  <Input
                    id="adur"
                    type="number"
                    min="0"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Repeat</Label>
                  <Select value={repeat} onValueChange={(v) => setRepeat(v as RepeatFrequency)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Does not repeat</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekdays">Weekdays</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as PriorityLevel)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={activityType} onValueChange={setActivityType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Any</SelectItem>
                    {settings.customActivityTypes.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as ActivityStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_CYCLE.map((s) => (
                      <SelectItem key={s} value={s}>{ACTIVITY_STATUS_META[s].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="aw">Score Weight</Label>
                <Input id="aw" type="number" step="0.5" min="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anotes">Notes</Label>
              <Textarea id="anotes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit">{editing ? "Save Changes" : "Schedule"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Save Template Dialog */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Save as Daily Template</DialogTitle>
            <DialogDescription>Reuse today&apos;s {dayActivities.length} activities on any future date.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveAsTemplate(e)} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="tpl-n">Template Name</Label>
              <Input id="tpl-n" value={tplName} onChange={(e) => setTplName(e.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setTemplateDialogOpen(false)}>Cancel</Button>
              <Button type="submit">Save Template</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
