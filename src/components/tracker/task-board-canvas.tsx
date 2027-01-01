"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  TouchSensor,
  closestCorners,
  defaultDropAnimationSideEffects,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDashed,
  LayoutGrid,
  Loader2,
  Plus,
  SkipForward,
} from "lucide-react";
import type {
  Activity,
  ActivityStatus,
  Category,
  Goal,
  TimeFormatPreference,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  BOARD_LANES,
  DENSITY_PAGE_SIZE,
  computeBoardDragUpdates,
  type BoardLaneMeta,
  type BoardLaneStatus,
  type TrackerDensity,
} from "./tracker-types";
import { SortableTaskCard, TaskCardContent } from "./task-card";

const LANE_PREFIX = "lane:";

const DROP_ANIMATION: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: { opacity: "0.35" },
    },
  }),
  duration: 200,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
};

function LaneIcon({ status }: { status: BoardLaneStatus }) {
  if (status === "completed") {
    return <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />;
  }
  if (status === "in_progress") {
    return <CircleDashed className="h-3.5 w-3.5 text-[var(--accent)]" />;
  }
  return <Circle className="h-3.5 w-3.5 text-[var(--text-secondary)]" />;
}

interface LaneContainerProps {
  lane: BoardLaneMeta;
  tasks: Activity[];
  totalActiveCount: number;
  goalMap: Map<string, Goal>;
  categoryMap: Map<string, Category>;
  timeFormat: TimeFormatPreference;
  density: TrackerDensity;
  isCollapsed: boolean;
  isDropTarget: boolean;
  visibleLimit: number;
  selectedIds: Set<string>;
  onToggleCollapse: (status: BoardLaneStatus) => void;
  onLoadMore: (status: BoardLaneStatus) => void;
  onShowAll: (status: BoardLaneStatus) => void;
  onToggleSelect: (id: string) => void;
  onEdit: (task: Activity) => void;
  onStatusChange: (task: Activity, status: ActivityStatus) => void;
  onDelete: (task: Activity) => void;
  onQuickAddInLane: (status: BoardLaneStatus) => void;
  mobileMode?: boolean;
}

const BoardLane = React.memo(function BoardLane({
  lane,
  tasks,
  totalActiveCount,
  goalMap,
  categoryMap,
  timeFormat,
  density,
  isCollapsed,
  isDropTarget,
  visibleLimit,
  selectedIds,
  onToggleCollapse,
  onLoadMore,
  onShowAll,
  onToggleSelect,
  onEdit,
  onStatusChange,
  onDelete,
  onQuickAddInLane,
  mobileMode = false,
}: LaneContainerProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${LANE_PREFIX}${lane.status}`,
    data: { type: "lane", status: lane.status },
  });

  const highlighted = isOver || isDropTarget;
  const pct =
    totalActiveCount > 0 ? Math.round((tasks.length / totalActiveCount) * 100) : 0;
  const shownTasks = tasks.slice(0, visibleLimit);
  const remaining = tasks.length - shownTasks.length;
  const sortableIds = React.useMemo(
    () => shownTasks.map((t) => t.id),
    [shownTasks]
  );
  const selectionMode = selectedIds.size > 0;

  return (
    <div
      ref={setNodeRef}
      data-lane={lane.status}
      className={cn(
        "flex flex-col rounded-2xl border border-[var(--border-subtle)] overflow-hidden transition-all duration-150",
        lane.surfaceClass,
        highlighted && lane.dropClass
      )}
    >
      {/* Lane Header */}
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[var(--border-subtle)]/80",
          lane.headerClass,
          isCollapsed && "border-b-0"
        )}
      >
        <button
          type="button"
          onClick={() => !mobileMode && onToggleCollapse(lane.status)}
          className={cn(
            "flex items-center gap-2 min-w-0 text-left",
            !mobileMode && "cursor-pointer"
          )}
          aria-expanded={mobileMode ? true : !isCollapsed}
        >
          {!mobileMode && (
            <span className="text-[var(--text-tertiary)]">
              {isCollapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </span>
          )}
          <LaneIcon status={lane.status} />
          <span className="text-xs font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {lane.title}
          </span>
          <motion.span
            key={tasks.length}
            initial={{ scale: 0.85, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.16 }}
            className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[var(--bg-card)]/85 border border-[var(--border-subtle)] px-1.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--text-secondary)]"
          >
            {tasks.length}
          </motion.span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {totalActiveCount > 0 && (
            <span className="font-mono text-[10px] tabular-nums text-[var(--text-tertiary)]">
              {pct}%
            </span>
          )}
          <button
            type="button"
            onClick={() => onQuickAddInLane(lane.status)}
            aria-label={`Add task to ${lane.title}`}
            title={`Add task to ${lane.title}`}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-tertiary)] hover:bg-[var(--bg-card)]/80 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Lane Body */}
      <AnimatePresence initial={false}>
        {(!isCollapsed || mobileMode) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="flex-1 flex flex-col min-h-[140px]"
          >
            <SortableContext
              items={sortableIds}
              strategy={verticalListSortingStrategy}
            >
              <div
                className={cn(
                  "flex-1 p-2.5",
                  density === "comfortable" ? "space-y-2" : "space-y-1.5"
                )}
              >
                {shownTasks.length === 0 ? (
                  <div
                    className={cn(
                      "flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-5 text-center transition-colors",
                      highlighted
                        ? "border-[var(--accent)]/60 bg-[var(--accent-soft)]/30"
                        : "border-[var(--border-subtle)]"
                    )}
                  >
                    <p className="text-[11px] text-[var(--text-tertiary)]">
                      {highlighted ? `Release to move to ${lane.title}` : lane.emptyText}
                    </p>
                    {!highlighted && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onQuickAddInLane(lane.status)}
                        className="h-7 px-2.5 text-[11px]"
                      >
                        <Plus className="h-3 w-3" />
                        Add task
                      </Button>
                    )}
                  </div>
                ) : (
                  shownTasks.map((task) => (
                    <SortableTaskCard
                      key={task.id}
                      task={task}
                      goal={task.goalId ? goalMap.get(task.goalId) : undefined}
                      category={
                        task.categoryId ? categoryMap.get(task.categoryId) : undefined
                      }
                      timeFormat={timeFormat}
                      density={density}
                      isSelected={selectedIds.has(task.id)}
                      selectionMode={selectionMode}
                      onToggleSelect={onToggleSelect}
                      onEdit={onEdit}
                      onStatusChange={onStatusChange}
                      onDelete={onDelete}
                    />
                  ))
                )}

                {/* Animated drop indicator at bottom of populated lane */}
                {highlighted && shownTasks.length > 0 && (
                  <div
                    aria-hidden="true"
                    className="h-1.5 rounded-full bg-[linear-gradient(90deg,var(--brand-indigo),var(--accent))] opacity-70 animate-pulse"
                  />
                )}
              </div>
            </SortableContext>

            {/* Pagination footer */}
            {remaining > 0 && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-[var(--border-subtle)]/70 bg-[var(--bg-primary)]/25">
                <button
                  type="button"
                  onClick={() => onLoadMore(lane.status)}
                  className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Load more ({remaining} left)
                </button>
                <button
                  type="button"
                  onClick={() => onShowAll(lane.status)}
                  className="text-[11px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Show all
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

interface TaskBoardCanvasProps {
  /** Filtered and sorted tasks to display on the board. */
  activities: Activity[];
  /** Full unfiltered active tasks for this day (used to compute authoritative lane sortOrder updates). */
  allDayActivities: Activity[];
  goalMap: Map<string, Goal>;
  categoryMap: Map<string, Category>;
  timeFormat: TimeFormatPreference;
  density: TrackerDensity;
  isSaving?: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onBoardCommit: (params: {
    updates: Activity[];
    movedTask: Activity;
    targetStatus: BoardLaneStatus;
    reorderedWithinLane: boolean;
  }) => void;
  onStatusChange: (task: Activity, status: ActivityStatus) => void;
  onEdit: (task: Activity) => void;
  onDelete: (task: Activity) => void;
  onQuickAdd: (initialStatus?: BoardLaneStatus) => void;
}

export function TaskBoardCanvas({
  activities,
  allDayActivities,
  goalMap,
  categoryMap,
  timeFormat,
  density,
  isSaving = false,
  selectedIds,
  onToggleSelect,
  onBoardCommit,
  onStatusChange,
  onEdit,
  onDelete,
  onQuickAdd,
}: TaskBoardCanvasProps) {
  const [boardCollapsed, setBoardCollapsed] = React.useState(false);
  const [collapsedLanes, setCollapsedLanes] = React.useState<Record<BoardLaneStatus, boolean>>({
    not_started: false,
    in_progress: false,
    completed: false,
  });
  const [mobileLane, setMobileLane] = React.useState<BoardLaneStatus>("not_started");
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [overLaneStatus, setOverLaneStatus] = React.useState<BoardLaneStatus | null>(null);

  const defaultLimit = DENSITY_PAGE_SIZE[density];
  const [laneLimits, setLaneLimits] = React.useState<Record<BoardLaneStatus, number>>({
    not_started: defaultLimit,
    in_progress: defaultLimit,
    completed: defaultLimit,
  });

  // Sensors tuned for smooth desktop drag, reliable touch long-press, and keyboard reordering
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const laneTasks = React.useMemo(() => {
    const grouped: Record<BoardLaneStatus, Activity[]> = {
      not_started: [],
      in_progress: [],
      completed: [],
    };
    for (const a of activities) {
      if (a.status === "not_started") grouped.not_started.push(a);
      else if (a.status === "in_progress") grouped.in_progress.push(a);
      else if (a.status === "completed") grouped.completed.push(a);
    }
    return grouped;
  }, [activities]);

  const skippedCount = React.useMemo(
    () => allDayActivities.filter((a) => a.status === "skipped").length,
    [allDayActivities]
  );

  const totalActiveCount =
    laneTasks.not_started.length +
    laneTasks.in_progress.length +
    laneTasks.completed.length;

  const activeTask = React.useMemo(
    () => (activeId ? allDayActivities.find((a) => a.id === activeId) ?? null : null),
    [activeId, allDayActivities]
  );

  const resolveLaneFromOverId = React.useCallback(
    (overId: string | null): BoardLaneStatus | null => {
      if (!overId) return null;
      if (overId.startsWith(LANE_PREFIX)) {
        const s = overId.slice(LANE_PREFIX.length);
        if (s === "not_started" || s === "in_progress" || s === "completed") {
          return s;
        }
        return null;
      }
      const target = allDayActivities.find((a) => a.id === overId);
      if (!target || target.status === "skipped") return null;
      return target.status;
    },
    [allDayActivities]
  );

  const handleDragStart = React.useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  }, []);

  const handleDragOver = React.useCallback(
    (event: DragOverEvent) => {
      const overId = event.over ? String(event.over.id) : null;
      const lane = resolveLaneFromOverId(overId);
      setOverLaneStatus(lane);
    },
    [resolveLaneFromOverId]
  );

  const handleDragCancel = React.useCallback(() => {
    setActiveId(null);
    setOverLaneStatus(null);
  }, []);

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveId(null);
      setOverLaneStatus(null);
      if (!over) return;

      const dayActiveTasks = allDayActivities.filter((a) => a.status !== "skipped");
      const result = computeBoardDragUpdates({
        dayActiveTasks,
        activeId: String(active.id),
        overId: String(over.id),
        lanePrefix: LANE_PREFIX,
      });
      if (!result) return;

      onBoardCommit({
        updates: result.updates,
        movedTask: result.movedTask,
        targetStatus: result.targetStatus,
        reorderedWithinLane: result.reorderedWithinLane,
      });
    },
    [allDayActivities, onBoardCommit]
  );

  const toggleLaneCollapse = React.useCallback((status: BoardLaneStatus) => {
    setCollapsedLanes((prev) => ({ ...prev, [status]: !prev[status] }));
  }, []);

  const loadMore = React.useCallback(
    (status: BoardLaneStatus) => {
      const step = DENSITY_PAGE_SIZE[density];
      setLaneLimits((prev) => ({ ...prev, [status]: prev[status] + step }));
    },
    [density]
  );

  const showAll = React.useCallback(
    (status: BoardLaneStatus) => {
      setLaneLimits((prev) => ({
        ...prev,
        [status]: Math.max(laneTasks[status].length, prev[status]),
      }));
    },
    [laneTasks]
  );

  return (
    <section
      aria-label="Task drag-and-drop board"
      className={cn(
        "rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/90 overflow-hidden surface-sheen",
        activeId && "select-none"
      )}
    >
      {/* Canvas Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[linear-gradient(135deg,rgba(25,25,182,0.26)_0%,rgba(139,92,246,0.22)_100%)] text-[var(--accent)]">
            <LayoutGrid className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold tracking-tight text-[var(--text-primary)]">
                Task Canvas
              </h2>
              {isSaving && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  Saving…
                </span>
              )}
            </div>
            <p className="text-[10px] text-[var(--text-tertiary)] truncate">
              Drag the handle to reorder or move tasks across lanes. Keyboard: Space to pick up, arrows to move.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onQuickAdd("not_started")}
            className="h-7 px-2.5 text-xs"
          >
            <Plus className="h-3 w-3" />
            Task
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setBoardCollapsed((c) => !c)}
            aria-label={boardCollapsed ? "Expand task canvas" : "Collapse task canvas"}
          >
            {boardCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {!boardCollapsed && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          measuring={{
            droppable: { strategy: MeasuringStrategy.Always },
          }}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          {/* Mobile Lane Tabs (< md) */}
          <div className="md:hidden px-3 pt-3 pb-1">
            <div
              role="tablist"
              aria-label="Task status lanes"
              className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1"
            >
              {BOARD_LANES.map((lane) => {
                const active = mobileLane === lane.status;
                const count = laneTasks[lane.status].length;
                return (
                  <button
                    key={lane.status}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setMobileLane(lane.status)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-medium transition-all cursor-pointer",
                      active
                        ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]"
                        : "text-[var(--text-tertiary)]"
                    )}
                  >
                    <LaneIcon status={lane.status} />
                    <span>{lane.shortTitle}</span>
                    <span className="font-mono text-[10px] tabular-nums opacity-80">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Single Active Lane */}
          <div className="md:hidden p-3">
            {BOARD_LANES.filter((l) => l.status === mobileLane).map((lane) => (
              <BoardLane
                key={lane.status}
                lane={lane}
                tasks={laneTasks[lane.status]}
                totalActiveCount={totalActiveCount}
                goalMap={goalMap}
                categoryMap={categoryMap}
                timeFormat={timeFormat}
                density={density}
                isCollapsed={false}
                isDropTarget={overLaneStatus === lane.status}
                visibleLimit={Math.max(laneLimits[lane.status], defaultLimit)}
                selectedIds={selectedIds}
                onToggleCollapse={toggleLaneCollapse}
                onLoadMore={loadMore}
                onShowAll={showAll}
                onToggleSelect={onToggleSelect}
                onEdit={onEdit}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                onQuickAddInLane={(s) => onQuickAdd(s)}
                mobileMode
              />
            ))}
          </div>

          {/* Desktop 3-Column Board (md+) */}
          <div className="hidden md:grid md:grid-cols-3 items-start gap-3 p-3.5 bg-[var(--bg-primary)]/35">
            {BOARD_LANES.map((lane) => (
              <BoardLane
                key={lane.status}
                lane={lane}
                tasks={laneTasks[lane.status]}
                totalActiveCount={totalActiveCount}
                goalMap={goalMap}
                categoryMap={categoryMap}
                timeFormat={timeFormat}
                density={density}
                isCollapsed={collapsedLanes[lane.status]}
                isDropTarget={overLaneStatus === lane.status && activeId !== null}
                visibleLimit={Math.max(laneLimits[lane.status], defaultLimit)}
                selectedIds={selectedIds}
                onToggleCollapse={toggleLaneCollapse}
                onLoadMore={loadMore}
                onShowAll={showAll}
                onToggleSelect={onToggleSelect}
                onEdit={onEdit}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                onQuickAddInLane={(s) => onQuickAdd(s)}
              />
            ))}
          </div>

          {/* Skipped tasks footnote */}
          {skippedCount > 0 && (
            <div className="flex items-center gap-1.5 border-t border-[var(--border-subtle)]/70 px-4 py-2 text-[11px] text-[var(--text-tertiary)] bg-[var(--bg-primary)]/20">
              <SkipForward className="h-3 w-3" />
              <span>
                {skippedCount} skipped {skippedCount === 1 ? "task" : "tasks"} visible in the list below.
              </span>
            </div>
          )}

          {/* Drag Overlay */}
          <DragOverlay dropAnimation={DROP_ANIMATION}>
            {activeTask ? (
              <div className="w-[280px] sm:w-[320px] pointer-events-none">
                <TaskCardContent
                  task={activeTask}
                  goal={
                    activeTask.goalId ? goalMap.get(activeTask.goalId) : undefined
                  }
                  category={
                    activeTask.categoryId
                      ? categoryMap.get(activeTask.categoryId)
                      : undefined
                  }
                  timeFormat={timeFormat}
                  density={density}
                  isOverlay
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </section>
  );
}
