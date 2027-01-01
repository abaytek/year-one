import type {
  Activity,
  ActivityStatus,
  Category,
  Goal,
  PriorityLevel,
} from "@/lib/types";

export type BoardLaneStatus = "not_started" | "in_progress" | "completed";

export type TrackerSortOption =
  | "custom"
  | "scheduled_time"
  | "priority"
  | "created_desc"
  | "alpha"
  | "updated_desc";

export type TrackerDensity = "comfortable" | "compact" | "list";

export type TrackerScheduleFilter = "all" | "scheduled" | "unscheduled";

export type TrackerCompletionFilter = "all" | "incomplete" | "completed";

export interface TrackerFilters {
  search: string;
  priorities: PriorityLevel[];
  statuses: ActivityStatus[];
  goalIds: string[];
  categoryIds: string[];
  schedule: TrackerScheduleFilter;
  completion: TrackerCompletionFilter;
}

export const DEFAULT_TRACKER_FILTERS: TrackerFilters = {
  search: "",
  priorities: [],
  statuses: [],
  goalIds: [],
  categoryIds: [],
  schedule: "all",
  completion: "all",
};

export const SORT_OPTION_LABELS: Record<TrackerSortOption, string> = {
  custom: "Custom order",
  scheduled_time: "Scheduled time",
  priority: "Priority",
  created_desc: "Recently created",
  alpha: "Alphabetical",
  updated_desc: "Recently updated",
};

export const DENSITY_PAGE_SIZE: Record<TrackerDensity, number> = {
  comfortable: 12,
  compact: 18,
  list: 24,
};

export const PRIORITY_RANK: Record<PriorityLevel, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export interface BoardLaneMeta {
  status: BoardLaneStatus;
  title: string;
  shortTitle: string;
  emptyText: string;
  surfaceClass: string;
  headerClass: string;
  dropClass: string;
  dotColor: string;
  accentColor: string;
}

export const BOARD_LANES: BoardLaneMeta[] = [
  {
    status: "not_started",
    title: "To Do",
    shortTitle: "To Do",
    emptyText: "Drop tasks here to plan your focus",
    surfaceClass: "lane-surface-todo",
    headerClass: "lane-header-todo",
    dropClass: "lane-drop-todo",
    dotColor: "var(--text-secondary)",
    accentColor: "var(--text-secondary)",
  },
  {
    status: "in_progress",
    title: "In Progress",
    shortTitle: "Active",
    emptyText: "Drag active tasks here while working",
    surfaceClass: "lane-surface-progress",
    headerClass: "lane-header-progress",
    dropClass: "lane-drop-progress",
    dotColor: "var(--accent)",
    accentColor: "var(--accent)",
  },
  {
    status: "completed",
    title: "Completed",
    shortTitle: "Done",
    emptyText: "Finished tasks land here",
    surfaceClass: "lane-surface-done",
    headerClass: "lane-header-done",
    dropClass: "lane-drop-done",
    dotColor: "var(--success)",
    accentColor: "var(--success)",
  },
];

export function isBoardLaneStatus(status: ActivityStatus): status is BoardLaneStatus {
  return status === "not_started" || status === "in_progress" || status === "completed";
}

export function countActiveFilters(filters: TrackerFilters): number {
  let count = 0;
  if (filters.search.trim()) count += 1;
  count += filters.priorities.length;
  count += filters.statuses.length;
  count += filters.goalIds.length;
  count += filters.categoryIds.length;
  if (filters.schedule !== "all") count += 1;
  if (filters.completion !== "all") count += 1;
  return count;
}

export function filterActivities(
  activities: Activity[],
  filters: TrackerFilters,
  goalMap: Map<string, Goal>,
  categoryMap: Map<string, Category>
): Activity[] {
  const q = filters.search.trim().toLowerCase();
  const prioritySet = filters.priorities.length > 0 ? new Set(filters.priorities) : null;
  const statusSet = filters.statuses.length > 0 ? new Set(filters.statuses) : null;
  const goalSet = filters.goalIds.length > 0 ? new Set(filters.goalIds) : null;
  const categorySet = filters.categoryIds.length > 0 ? new Set(filters.categoryIds) : null;

  return activities.filter((a) => {
    if (prioritySet && !prioritySet.has(a.priority)) return false;
    if (statusSet && !statusSet.has(a.status)) return false;
    if (goalSet && (!a.goalId || !goalSet.has(a.goalId))) return false;
    if (categorySet && (!a.categoryId || !categorySet.has(a.categoryId))) return false;
    if (filters.schedule === "scheduled" && !a.scheduledTime) return false;
    if (filters.schedule === "unscheduled" && Boolean(a.scheduledTime)) return false;
    if (filters.completion === "completed" && a.status !== "completed") return false;
    if (filters.completion === "incomplete" && a.status === "completed") return false;

    if (q) {
      const goalName = a.goalId ? goalMap.get(a.goalId)?.name ?? "" : "";
      const catName = a.categoryId ? categoryMap.get(a.categoryId)?.name ?? "" : "";
      const haystack = `${a.title} ${a.description ?? ""} ${a.notes ?? ""} ${goalName} ${catName} ${a.activityType ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

function compareCustomOrder(a: Activity, b: Activity): number {
  const aOrder = typeof a.sortOrder === "number" ? a.sortOrder : Number.MAX_SAFE_INTEGER;
  const bOrder = typeof b.sortOrder === "number" ? b.sortOrder : Number.MAX_SAFE_INTEGER;
  if (aOrder !== bOrder) return aOrder - bOrder;
  const timeCmp = (a.scheduledTime || "99:99").localeCompare(b.scheduledTime || "99:99");
  if (timeCmp !== 0) return timeCmp;
  return a.createdAt.localeCompare(b.createdAt);
}

export function sortActivities(
  activities: Activity[],
  sortBy: TrackerSortOption
): Activity[] {
  const copy = [...activities];
  switch (sortBy) {
    case "custom":
      return copy.sort(compareCustomOrder);
    case "scheduled_time":
      return copy.sort(
        (a, b) =>
          (a.scheduledTime || "99:99").localeCompare(b.scheduledTime || "99:99") ||
          compareCustomOrder(a, b)
      );
    case "priority":
      return copy.sort(
        (a, b) =>
          PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
          compareCustomOrder(a, b)
      );
    case "created_desc":
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "updated_desc":
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    case "alpha":
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    default:
      return copy.sort(compareCustomOrder);
  }
}

/**
 * Re-indexes a target lane's items with clean spaced `sortOrder` values (0, 10, 20, ...)
 * capped safely within the 0..1000000 bound, returning only the records
 * whose status or sortOrder actually changed.
 */
export function buildNormalizedLaneUpdates(
  orderedTasks: Activity[],
  targetStatus: BoardLaneStatus
): Activity[] {
  const now = new Date().toISOString();
  const changed: Activity[] = [];

  orderedTasks.forEach((task, index) => {
    const nextSortOrder = Math.min(index * 10, 1000000);
    const statusChanged = task.status !== targetStatus;
    const orderChanged = task.sortOrder !== nextSortOrder;

    if (statusChanged || orderChanged) {
      changed.push({
        ...task,
        status: targetStatus,
        sortOrder: nextSortOrder,
        completedAt:
          targetStatus === "completed"
            ? task.status === "completed" && task.completedAt
              ? task.completedAt
              : now
            : undefined,
        updatedAt: now,
      });
    }
  });

  return changed;
}

/**
 * Returns the next available sortOrder at the end of a given day's task list.
 */
export function nextSortOrderForDate(activitiesForDate: Activity[]): number {
  let max = -10;
  for (const a of activitiesForDate) {
    if (typeof a.sortOrder === "number" && a.sortOrder > max) {
      max = a.sortOrder;
    }
  }
  return Math.min(Math.max(max + 10, 0), 1000000);
}

/**
 * Compute updated lane ordering for cross-lane move or intra-lane reorder.
 * Supports dropping onto a card ID or a lane container ID (`lane:<status>`).
 */
export function computeBoardDragUpdates(params: {
  dayActiveTasks: Activity[];
  activeId: string;
  overId: string;
  lanePrefix?: string;
}): {
  updates: Activity[];
  movedTask: Activity;
  sourceStatus: BoardLaneStatus;
  targetStatus: BoardLaneStatus;
  reorderedWithinLane: boolean;
} | null {
  const { dayActiveTasks, activeId, overId, lanePrefix = "lane:" } = params;
  const activeTask = dayActiveTasks.find((t) => t.id === activeId);
  if (!activeTask || !isBoardLaneStatus(activeTask.status)) return null;

  const sourceStatus = activeTask.status;
  let targetStatus: BoardLaneStatus | null = null;
  let overTaskId: string | null = null;

  if (overId.startsWith(lanePrefix)) {
    const candidate = overId.slice(lanePrefix.length) as ActivityStatus;
    if (isBoardLaneStatus(candidate)) {
      targetStatus = candidate;
    }
  } else {
    const overTask = dayActiveTasks.find((t) => t.id === overId);
    if (overTask && isBoardLaneStatus(overTask.status)) {
      targetStatus = overTask.status;
      overTaskId = overTask.id;
    }
  }

  if (!targetStatus) return null;

  const byLane = (status: BoardLaneStatus) =>
    sortActivities(
      dayActiveTasks.filter((t) => t.status === status),
      "custom"
    );

  if (sourceStatus === targetStatus) {
    if (!overTaskId || overTaskId === activeId) return null;
    const laneItems = byLane(sourceStatus);
    const oldIndex = laneItems.findIndex((t) => t.id === activeId);
    const newIndex = laneItems.findIndex((t) => t.id === overTaskId);
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return null;

    const reordered = [...laneItems];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    const updates = buildNormalizedLaneUpdates(reordered, sourceStatus);
    if (updates.length === 0) return null;

    return {
      updates,
      movedTask: updates.find((u) => u.id === activeId) ?? activeTask,
      sourceStatus,
      targetStatus,
      reorderedWithinLane: true,
    };
  }

  // Cross-lane move
  const sourceItems = byLane(sourceStatus).filter((t) => t.id !== activeId);
  const targetItems = byLane(targetStatus).filter((t) => t.id !== activeId);
  const insertAt = overTaskId
    ? Math.max(
        0,
        targetItems.findIndex((t) => t.id === overTaskId)
      )
    : targetItems.length;

  const nextTarget = [...targetItems];
  nextTarget.splice(insertAt === -1 ? targetItems.length : insertAt, 0, activeTask);

  const updates = [
    ...buildNormalizedLaneUpdates(sourceItems, sourceStatus),
    ...buildNormalizedLaneUpdates(nextTarget, targetStatus),
  ];

  return {
    updates,
    movedTask: updates.find((u) => u.id === activeId) ?? {
      ...activeTask,
      status: targetStatus,
    },
    sourceStatus,
    targetStatus,
    reorderedWithinLane: false,
  };
}
