"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Check,
  Clock,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Repeat,
  SkipForward,
  Trash2,
  Circle,
  CircleDashed,
  CheckCircle2,
  Timer,
} from "lucide-react";
import type {
  Activity,
  ActivityStatus,
  Category,
  Goal,
  TimeFormatPreference,
} from "@/lib/types";
import { PRIORITY_META } from "@/lib/constants";
import { cn, formatTimeDisplay } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TrackerDensity } from "./tracker-types";

interface TaskCardSharedProps {
  task: Activity;
  goal?: Goal;
  category?: Category;
  timeFormat: TimeFormatPreference;
  density: TrackerDensity;
  isSelected?: boolean;
  selectionMode?: boolean;
  isOverlay?: boolean;
  isDragging?: boolean;
  onToggleSelect?: (id: string) => void;
  onEdit?: (task: Activity) => void;
  onStatusChange?: (task: Activity, nextStatus: ActivityStatus) => void;
  onDelete?: (task: Activity) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>;
}

const MOVE_OPTIONS: Array<{
  status: ActivityStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { status: "not_started", label: "To Do", icon: Circle },
  { status: "in_progress", label: "In Progress", icon: CircleDashed },
  { status: "completed", label: "Completed", icon: CheckCircle2 },
  { status: "skipped", label: "Skipped", icon: SkipForward },
];

export const TaskCardContent = React.forwardRef<HTMLDivElement, TaskCardSharedProps & React.HTMLAttributes<HTMLDivElement>>(
  function TaskCardContent(
    {
      task,
      goal,
      category,
      timeFormat,
      density,
      isSelected = false,
      selectionMode = false,
      isOverlay = false,
      isDragging = false,
      onToggleSelect,
      onEdit,
      onStatusChange,
      onDelete,
      dragHandleProps,
      className,
      style,
      ...rest
    },
    ref
  ) {
    const pMeta = PRIORITY_META[task.priority];
    const isCompleted = task.status === "completed";
    const isCompact = density === "compact";
    const isList = density === "list";

    return (
      <div
        ref={ref}
        style={style}
        data-task-id={task.id}
        className={cn(
          "group relative rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] transition-[border-color,background-color,box-shadow,opacity] duration-150",
          "hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]/45",
          isSelected && "border-[var(--accent)]/60 bg-[var(--accent-soft)]/35",
          isCompleted && !isOverlay && "bg-[var(--bg-card)]/75",
          isDragging && "opacity-30 border-dashed border-[var(--accent)]/60",
          isOverlay && "task-card-dragging select-none cursor-grabbing rotate-[0.8deg] scale-[1.02]",
          isList ? "px-2.5 py-2" : isCompact ? "px-2.5 py-2" : "p-3",
          className
        )}
        {...rest}
      >
        <div
          className={cn(
            "flex gap-2",
            isList ? "items-center" : "items-start"
          )}
        >
          {/* Dedicated drag handle */}
          <button
            type="button"
            {...dragHandleProps}
            aria-label={`Drag "${task.title}"`}
            className={cn(
              "shrink-0 touch-none select-none flex items-center justify-center rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-grab active:cursor-grabbing transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
              isList ? "h-8 w-6 sm:h-6 sm:w-5" : "h-8 w-6 sm:h-6 sm:w-5 mt-0.5 -ml-1"
            )}
          >
            <GripVertical className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>

          {/* Selection checkbox */}
          {!isOverlay && onToggleSelect && (
            <button
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              aria-label={`Select "${task.title}"`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(task.id);
              }}
              className={cn(
                "shrink-0 flex h-5 w-5 sm:h-4 sm:w-4 items-center justify-center rounded border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
                isList ? "" : "mt-1",
                isSelected
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white opacity-100"
                  : selectionMode
                    ? "border-[var(--border-strong)] opacity-100 hover:border-[var(--accent)]"
                    : "border-[var(--border-strong)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:border-[var(--accent)]"
              )}
            >
              {isSelected && <Check className="h-3 w-3 sm:h-2.5 sm:w-2.5 stroke-[3]" />}
            </button>
          )}

          {/* Main Content */}
          <div
            className={cn(
              "min-w-0 flex-1",
              isList ? "flex items-center justify-between gap-2" : "space-y-1.5"
            )}
          >
            <div className={cn("min-w-0", isList && "flex-1 flex items-center gap-2")}>
              <button
                type="button"
                onClick={() => onEdit?.(task)}
                title={task.title}
                className={cn(
                  "text-left font-medium leading-snug transition-colors hover:text-[var(--accent)] cursor-pointer focus-visible:outline-none focus-visible:underline",
                  isList
                    ? "text-sm sm:text-xs truncate block max-w-full"
                    : isCompact
                      ? "text-sm sm:text-xs truncate block w-full"
                      : "text-[15px] sm:text-[13px] line-clamp-2",
                  isCompleted
                    ? "line-through text-[var(--text-tertiary)]"
                    : "text-[var(--text-primary)]"
                )}
              >
                {task.title}
              </button>

              {!isList && !isCompact && task.description && (
                <p className="text-xs sm:text-[11px] text-[var(--text-tertiary)] line-clamp-1">
                  {task.description}
                </p>
              )}
            </div>

            {/* Metadata row */}
            <div
              className={cn(
                "flex items-center gap-1.5 text-[11px] sm:text-[10px] text-[var(--text-tertiary)]",
                isList ? "shrink-0 flex-nowrap" : "flex-wrap"
              )}
            >
              <span
                className="inline-flex h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: pMeta.color }}
                title={`${pMeta.label} priority`}
                aria-label={`${pMeta.label} priority`}
              />

              {task.scheduledTime && (
                <span className="inline-flex items-center gap-1 sm:gap-0.5 font-mono tabular-nums whitespace-nowrap">
                  <Clock className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                  {formatTimeDisplay(task.scheduledTime, timeFormat)}
                </span>
              )}

              {!isList && !isCompact && task.durationMinutes ? (
                <span className="inline-flex items-center gap-1 sm:gap-0.5 font-mono tabular-nums whitespace-nowrap">
                  <Timer className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                  {task.durationMinutes}m
                </span>
              ) : null}

              {task.repeat !== "none" && (
                <span title={`Repeats ${task.repeat}`}>
                  <Repeat className="h-3 w-3 sm:h-2.5 sm:w-2.5 text-[var(--accent)]/80" />
                </span>
              )}

              {goal && !isList && (
                <Badge
                  variant="accent"
                  className="text-[11px] sm:text-[10px] px-2 sm:px-1.5 py-0.5 sm:py-0 max-w-[140px] truncate"
                >
                  {goal.name}
                </Badge>
              )}

              {category && !isCompact && !isList && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2 sm:px-1.5 py-0.5 sm:py-0 text-[11px] sm:text-[10px] text-[var(--text-secondary)] max-w-[120px] truncate">
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: category.color }}
                  />
                  <span className="truncate">{category.name}</span>
                </span>
              )}
            </div>
          </div>

          {/* Actions (hover on desktop, always accessible on touch) */}
          {!isOverlay && (
            <div className="shrink-0 flex items-center gap-0.5">
              {/* Quick Complete Toggle */}
              {onStatusChange && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange(
                      task,
                      isCompleted ? "not_started" : "completed"
                    );
                  }}
                  title={isCompleted ? "Reopen task" : "Mark completed"}
                  aria-label={isCompleted ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
                  className={cn(
                    "flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-lg sm:rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
                    isCompleted
                      ? "text-[var(--success)] bg-[var(--success-soft)] hover:bg-[var(--success-soft)]/80"
                      : "text-[var(--text-tertiary)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-[var(--success)] hover:bg-[var(--success-soft)]"
                  )}
                >
                  <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              )}

              {onEdit && !isList && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(task);
                  }}
                  title="Edit task"
                  aria-label={`Edit "${task.title}"`}
                  className="hidden sm:flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`More actions for "${task.title}"`}
                    className="flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-lg sm:rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <MoreHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 sm:w-48">
                  <DropdownMenuItem onClick={() => onEdit?.(task)}>
                    <Pencil className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                    Edit / Reschedule
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[11px] sm:text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] py-1.5 sm:py-1">
                    Move to
                  </DropdownMenuLabel>
                  {MOVE_OPTIONS.filter((opt) => opt.status !== task.status).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <DropdownMenuItem
                        key={opt.status}
                        onClick={() => onStatusChange?.(task, opt.status)}
                      >
                        <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                        {opt.label}
                      </DropdownMenuItem>
                    );
                  })}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-400 focus:text-red-400 focus:bg-red-500/10"
                    onClick={() => onDelete?.(task)}
                  >
                    <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>
    );
  }
);

export const SortableTaskCard = React.memo(function SortableTaskCard(
  props: Omit<TaskCardSharedProps, "dragHandleProps" | "isOverlay" | "isDragging">
) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: props.task.id,
    data: {
      type: "task",
      status: props.task.status,
      task: props.task,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <TaskCardContent
      ref={setNodeRef}
      style={style}
      isDragging={isDragging}
      dragHandleProps={{ ...attributes, ...listeners }}
      {...props}
    />
  );
});
