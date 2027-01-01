"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  X,
  Rows3,
  LayoutGrid,
  List,
  ArrowUpDown,
  CheckCircle2,
  CircleDashed,
  Circle,
  Flag,
  Trash2,
  CheckSquare,
} from "lucide-react";
import type {
  ActivityStatus,
  Category,
  Goal,
  PriorityLevel,
} from "@/lib/types";
import { ACTIVITY_STATUS_META, PRIORITY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DEFAULT_TRACKER_FILTERS,
  SORT_OPTION_LABELS,
  countActiveFilters,
  type TrackerCompletionFilter,
  type TrackerDensity,
  type TrackerFilters,
  type TrackerScheduleFilter,
  type TrackerSortOption,
} from "./tracker-types";

interface TrackerToolbarProps {
  filters: TrackerFilters;
  onFiltersChange: (next: TrackerFilters) => void;
  sortBy: TrackerSortOption;
  onSortChange: (sort: TrackerSortOption) => void;
  density: TrackerDensity;
  onDensityChange: (density: TrackerDensity) => void;
  goals: Goal[];
  categories: Category[];
  visibleCount: number;
  totalCount: number;
  selectedCount: number;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onBulkStatus: (status: ActivityStatus) => void;
  onBulkPriority: (priority: PriorityLevel) => void;
  onBulkDelete: () => void;
  isBulkBusy?: boolean;
}

const PRIORITY_OPTIONS: PriorityLevel[] = ["high", "medium", "low"];
const STATUS_OPTIONS: ActivityStatus[] = [
  "not_started",
  "in_progress",
  "completed",
  "skipped",
];

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function TrackerToolbar({
  filters,
  onFiltersChange,
  sortBy,
  onSortChange,
  density,
  onDensityChange,
  goals,
  categories,
  visibleCount,
  totalCount,
  selectedCount,
  onSelectAllVisible,
  onClearSelection,
  onBulkStatus,
  onBulkPriority,
  onBulkDelete,
  isBulkBusy = false,
}: TrackerToolbarProps) {
  const [searchDraft, setSearchDraft] = React.useState(filters.search);
  const [filterOpen, setFilterOpen] = React.useState(false);

  // Sync external clear-all into local searchDraft only when filters.search resets to empty
  const prevExternalSearch = React.useRef(filters.search);
  React.useEffect(() => {
    if (prevExternalSearch.current !== filters.search) {
      prevExternalSearch.current = filters.search;
      if (filters.search === "" && searchDraft !== "") {
        const t = window.setTimeout(() => setSearchDraft(""), 0);
        return () => window.clearTimeout(t);
      }
    }
  }, [filters.search, searchDraft]);

  // Debounce search query updates (220ms)
  React.useEffect(() => {
    if (searchDraft === filters.search) return;
    const timer = window.setTimeout(() => {
      onFiltersChange({ ...filters, search: searchDraft });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchDraft, filters, onFiltersChange]);

  const activeFilterCount = React.useMemo(
    () => countActiveFilters(filters),
    [filters]
  );

  const hasNonSearchFilters =
    filters.priorities.length > 0 ||
    filters.statuses.length > 0 ||
    filters.goalIds.length > 0 ||
    filters.categoryIds.length > 0 ||
    filters.schedule !== "all" ||
    filters.completion !== "all";

  const clearAllFilters = () => {
    setSearchDraft("");
    onFiltersChange(DEFAULT_TRACKER_FILTERS);
  };

  return (
    <div className="space-y-2.5">
      {/* Main Control Bar */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-full lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-tertiary)]" />
          <Input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search tasks, notes, goals, or categories..."
            aria-label="Search tasks"
            className="h-9 pl-9 pr-8 text-xs rounded-[10px] bg-[var(--bg-secondary)]"
          />
          {searchDraft && (
            <button
              type="button"
              onClick={() => {
                setSearchDraft("");
                onFiltersChange({ ...filters, search: "" });
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filter / Sort / Density */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Multi-filter popover */}
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant={hasNonSearchFilters ? "default" : "secondary"}
                size="sm"
                className="h-9 px-3 rounded-[10px] text-xs gap-1.5"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white/20 px-1 font-mono text-[10px] font-semibold">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-[calc(100vw-2rem)] sm:w-[340px] p-4 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Filter tasks
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {/* Priority */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  Priority
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRIORITY_OPTIONS.map((p) => {
                    const active = filters.priorities.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() =>
                          onFiltersChange({
                            ...filters,
                            priorities: toggleArrayItem(filters.priorities, p),
                          })
                        }
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: PRIORITY_META[p].color }}
                        />
                        {PRIORITY_META[p].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  Status
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((s) => {
                    const active = filters.statuses.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          onFiltersChange({
                            ...filters,
                            statuses: toggleArrayItem(filters.statuses, s),
                          })
                        }
                        className={cn(
                          "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        {ACTIVITY_STATUS_META[s].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Schedule & Completion */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                    Schedule
                  </p>
                  <Select
                    value={filters.schedule}
                    onValueChange={(v) =>
                      onFiltersChange({
                        ...filters,
                        schedule: v as TrackerScheduleFilter,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="scheduled">Scheduled</SelectItem>
                      <SelectItem value="unscheduled">Unscheduled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                    Completion
                  </p>
                  <Select
                    value={filters.completion}
                    onValueChange={(v) =>
                      onFiltersChange({
                        ...filters,
                        completion: v as TrackerCompletionFilter,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="incomplete">Incomplete</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Goals */}
              {goals.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                    Goals
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {goals.map((g) => {
                      const active = filters.goalIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            onFiltersChange({
                              ...filters,
                              goalIds: toggleArrayItem(filters.goalIds, g.id),
                            })
                          }
                          className={cn(
                            "max-w-[140px] truncate rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                            active
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Categories */}
              {categories.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                    Categories
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {categories.map((c) => {
                      const active = filters.categoryIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            onFiltersChange({
                              ...filters,
                              categoryIds: toggleArrayItem(filters.categoryIds, c.id),
                            })
                          }
                          className={cn(
                            "inline-flex max-w-[140px] items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                            active
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="truncate">{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </PopoverContent>
          </Popover>

          {/* Sort */}
          <Select
            value={sortBy}
            onValueChange={(v) => onSortChange(v as TrackerSortOption)}
          >
            <SelectTrigger
              aria-label="Sort tasks"
              className="h-9 w-[158px] rounded-[10px] text-xs bg-[var(--bg-secondary)] gap-1.5"
            >
              <ArrowUpDown className="h-3 w-3 shrink-0 text-[var(--text-tertiary)]" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(SORT_OPTION_LABELS) as TrackerSortOption[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {SORT_OPTION_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Density switcher */}
          <div
            role="group"
            aria-label="Card display density"
            className="inline-flex h-9 items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5"
          >
            {(
              [
                { value: "comfortable", icon: LayoutGrid, label: "Comfortable" },
                { value: "compact", icon: Rows3, label: "Compact" },
                { value: "list", icon: List, label: "List" },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = density === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onDensityChange(opt.value)}
                  title={`${opt.label} view`}
                  aria-label={`${opt.label} view`}
                  aria-pressed={active}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active filter chips & match count */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-mono tabular-nums text-[var(--text-tertiary)] mr-1">
            {visibleCount} of {totalCount}
          </span>
          {filters.priorities.map((p) => (
            <Badge key={p} variant="secondary" className="gap-1 pr-1 py-0.5">
              {PRIORITY_META[p].label}
              <button
                type="button"
                aria-label={`Remove ${PRIORITY_META[p].label} filter`}
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    priorities: filters.priorities.filter((x) => x !== p),
                  })
                }
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          ))}
          {filters.statuses.map((s) => (
            <Badge key={s} variant="secondary" className="gap-1 pr-1 py-0.5">
              {ACTIVITY_STATUS_META[s].label}
              <button
                type="button"
                aria-label={`Remove ${ACTIVITY_STATUS_META[s].label} filter`}
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    statuses: filters.statuses.filter((x) => x !== s),
                  })
                }
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          ))}
          {filters.schedule !== "all" && (
            <Badge variant="secondary" className="gap-1 pr-1 py-0.5 capitalize">
              {filters.schedule}
              <button
                type="button"
                onClick={() => onFiltersChange({ ...filters, schedule: "all" })}
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          )}
          {filters.completion !== "all" && (
            <Badge variant="secondary" className="gap-1 pr-1 py-0.5 capitalize">
              {filters.completion}
              <button
                type="button"
                onClick={() => onFiltersChange({ ...filters, completion: "all" })}
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          )}
          {filters.goalIds.map((id) => {
            const name = goals.find((g) => g.id === id)?.name ?? "Goal";
            return (
              <Badge key={id} variant="accent" className="gap-1 pr-1 py-0.5 max-w-[160px]">
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      goalIds: filters.goalIds.filter((x) => x !== id),
                    })
                  }
                  className="hover:text-white cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            );
          })}
          {filters.categoryIds.map((id) => {
            const name = categories.find((c) => c.id === id)?.name ?? "Category";
            return (
              <Badge key={id} variant="secondary" className="gap-1 pr-1 py-0.5 max-w-[160px]">
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      categoryIds: filters.categoryIds.filter((x) => x !== id),
                    })
                  }
                  className="hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            );
          })}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-1 text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Contextual Bulk Action Toolbar */}
      <AnimatePresence initial={false}>
        {selectedCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            role="region"
            aria-label="Bulk task actions"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 px-3 py-2 backdrop-blur-sm"
          >
            <div className="flex items-center gap-2 text-xs">
              <CheckSquare className="h-4 w-4 text-[var(--accent)]" />
              <span className="font-semibold font-mono tabular-nums">
                {selectedCount}
              </span>
              <span className="text-[var(--text-secondary)]">selected</span>
              {selectedCount < visibleCount && (
                <button
                  type="button"
                  onClick={onSelectAllVisible}
                  className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Select all ({visibleCount})
                </button>
              )}
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[11px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isBulkBusy}
                onClick={() => onBulkStatus("completed")}
                className="h-7 px-2.5 text-[11px]"
              >
                <CheckCircle2 className="h-3 w-3 text-[var(--success)]" />
                Complete
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isBulkBusy}
                onClick={() => onBulkStatus("in_progress")}
                className="h-7 px-2.5 text-[11px]"
              >
                <CircleDashed className="h-3 w-3 text-[var(--accent)]" />
                In Progress
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isBulkBusy}
                onClick={() => onBulkStatus("not_started")}
                className="h-7 px-2.5 text-[11px]"
              >
                <Circle className="h-3 w-3" />
                To Do
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isBulkBusy}
                    className="h-7 px-2.5 text-[11px]"
                  >
                    <Flag className="h-3 w-3" />
                    Priority
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-36">
                  {PRIORITY_OPTIONS.map((p) => (
                    <DropdownMenuItem
                      key={p}
                      onClick={() => onBulkPriority(p)}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: PRIORITY_META[p].color }}
                      />
                      {PRIORITY_META[p].label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isBulkBusy}
                    className="h-7 px-2.5 text-[11px]"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Delete {selectedCount} selected{" "}
                      {selectedCount === 1 ? "task" : "tasks"}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes the selected activities from your tracker.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={onBulkDelete}>
                      Delete {selectedCount}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
