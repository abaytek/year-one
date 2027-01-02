"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Target,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Archive,
  Pause,
  Play,
  ArrowUp,
  ArrowDown,
  Flag,
  Check,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  calculateGoalProgress,
  deleteGoal,
  deleteMilestone,
  duplicateGoal,
  saveGoal,
  saveMilestone,
} from "@/lib/services/goals.service";
import { GOAL_TYPE_META, PALETTE_SWATCHES, PRIORITY_META } from "@/lib/constants";
import type { Goal, GoalStatus, GoalType, Milestone, PriorityLevel } from "@/lib/types";
import { formatCurrency, formatNumber, formatShortDate } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import {
  ColorSelector,
  FormDisclosure,
  FormField,
  InlineExampleChips,
  PrioritySelector,
} from "@/components/ui/form-kit";
import { CelebrationBurst } from "@/components/ui/motion-primitives";
import { toast } from "sonner";

const GOAL_EXAMPLES = [
  "Read 20 books this year",
  "Save for a new laptop",
  "Improve my fitness",
  "Learn Spanish",
];

export default function GoalsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { goals, milestones, categories, settings, todayKey, refreshGoals } = useData();

  const [tab, setTab] = React.useState<"active" | "paused" | "completed" | "archived" | "all">("active");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Goal | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Goal | null>(null);

  // Goal Form
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("none");
  const [color, setColor] = React.useState(PALETTE_SWATCHES[0]);
  const [type, setType] = React.useState<GoalType>("numeric");
  const [unit, setUnit] = React.useState("");
  const [startValue, setStartValue] = React.useState("0");
  const [targetValue, setTargetValue] = React.useState("100");
  const [currentValue, setCurrentValue] = React.useState("0");
  const [startDate, setStartDate] = React.useState(todayKey);
  const [deadline, setDeadline] = React.useState(`${todayKey.slice(0, 4)}-12-31`);
  const [priority, setPriority] = React.useState<PriorityLevel>("medium");
  const [status, setStatus] = React.useState<GoalStatus>("active");
  const [notes, setNotes] = React.useState("");
  const [starterSteps, setStarterSteps] = React.useState<string[]>([]);
  const [starterStepInput, setStarterStepInput] = React.useState("");
  const [formError, setFormError] = React.useState("");
  const [savingGoal, setSavingGoal] = React.useState(false);

  // Progress Dialog
  const [progressGoal, setProgressGoal] = React.useState<Goal | null>(null);
  const [progressVal, setProgressVal] = React.useState("");
  const [progressNote, setProgressNote] = React.useState("");

  // Milestone Dialog
  const [msGoal, setMsGoal] = React.useState<Goal | null>(null);
  const [msTitle, setMsTitle] = React.useState("");
  const [msDueDate, setMsDueDate] = React.useState(todayKey);
  const [celebrateKey, setCelebrateKey] = React.useState(0);

  const filtered = React.useMemo(() => {
    if (tab === "all") return goals;
    return goals.filter((g) => g.status === tab);
  }, [goals, tab]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setCategoryId("none");
    setColor(PALETTE_SWATCHES[0]);
    setType("numeric");
    setUnit("");
    setStartValue("0");
    setTargetValue("100");
    setCurrentValue("0");
    setStartDate(todayKey);
    setDeadline(`${todayKey.slice(0, 4)}-12-31`);
    setPriority("medium");
    setStatus("active");
    setNotes("");
    setStarterSteps([]);
    setStarterStepInput("");
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditing(g);
    setName(g.name);
    setDescription(g.description);
    setCategoryId(g.categoryId || "none");
    setColor(g.color || PALETTE_SWATCHES[0]);
    setType(g.type);
    setUnit(g.unit);
    setStartValue(String(g.startValue));
    setTargetValue(String(g.targetValue));
    setCurrentValue(String(g.currentValue));
    setStartDate(g.startDate);
    setDeadline(g.deadline);
    setPriority(g.priority);
    setStatus(g.status);
    setNotes(g.notes || "");
    setStarterSteps([]);
    setStarterStepInput("");
    setFormError("");
    setDialogOpen(true);
  };

  const addStarterStep = () => {
    const clean = starterStepInput.trim();
    if (!clean) return;
    setStarterSteps((prev) => [...prev, clean]);
    setStarterStepInput("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) {
      setFormError("Please enter a name for your goal.");
      return;
    }
    if (startDate && deadline && deadline < startDate) {
      setFormError("Target date cannot be earlier than the start date.");
      return;
    }
    setFormError("");
    setSavingGoal(true);
    try {
      const savedGoal = await saveGoal(user.uid, {
        id: editing?.id,
        createdAt: editing?.createdAt,
        history: editing?.history ?? [],
        sortOrder: editing?.sortOrder ?? goals.length,
        name,
        description,
        categoryId: categoryId === "none" ? "" : categoryId,
        color,
        type,
        unit:
          type === "financial" ? "USD" : type === "percentage" ? "%" : unit,
        startValue: Number(startValue) || 0,
        targetValue:
          type === "boolean"
            ? 1
            : type === "percentage"
              ? 100
              : Number(targetValue) || 0,
        currentValue: Number(currentValue) || 0,
        startDate,
        deadline,
        priority,
        status,
        notes,
      });
      if (!editing && starterSteps.length > 0) {
        const defaultDue = deadline || `${todayKey.slice(0, 4)}-12-31`;
        await Promise.all(
          starterSteps.map((stepTitle, idx) =>
            saveMilestone(user.uid, {
              goalId: savedGoal.id,
              title: stepTitle,
              dueDate: defaultDue,
              completed: false,
              sortOrder: idx,
            })
          )
        );
      }
      await refreshGoals();
      setDialogOpen(false);
      if (editing) {
        toast.success("Goal updated");
      } else {
        toast.success("Your goal is ready. Let's turn it into daily progress.", {
          action: {
            label: "Add a habit",
            onClick: () => router.push("/habits"),
          },
        });
      }
    } catch {
      toast.error("Could not save your goal. Your changes are still here — please try again.");
    } finally {
      setSavingGoal(false);
    }
  };

  const handleProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !progressGoal) return;
    const val = Number(progressVal) || 0;
    const nextHist = [
      ...(progressGoal.history || []),
      { date: todayKey, value: val, note: progressNote.trim() || undefined },
    ];
    const done =
      (progressGoal.type === "boolean" && val >= 1) ||
      (progressGoal.type === "percentage" && val >= 100) ||
      (progressGoal.targetValue > 0 && val >= progressGoal.targetValue);
    await saveGoal(user.uid, {
      ...progressGoal,
      currentValue: val,
      status: done ? "completed" : progressGoal.status,
      history: nextHist,
    });
    await refreshGoals();
    setProgressGoal(null);
    setProgressNote("");
    if (done) {
      setCelebrateKey((k) => k + 1);
      toast.success("Goal completed! Incredible work.");
    } else {
      toast.success("Progress logged");
    }
  };

  const handleMove = async (goal: Goal, dir: -1 | 1) => {
    if (!user) return;
    const idx = filtered.findIndex((g) => g.id === goal.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= filtered.length) return;
    const other = filtered[swapIdx];
    await Promise.all([
      saveGoal(user.uid, { ...goal, sortOrder: other.sortOrder ?? swapIdx }),
      saveGoal(user.uid, { ...other, sortOrder: goal.sortOrder ?? idx }),
    ]);
    await refreshGoals();
  };

  const handleStatusChange = async (goal: Goal, nextStatus: GoalStatus) => {
    if (!user) return;
    await saveGoal(user.uid, { ...goal, status: nextStatus });
    await refreshGoals();
    toast.success(`Goal marked ${nextStatus}`);
  };

  const handleDuplicate = async (goal: Goal) => {
    if (!user) return;
    await duplicateGoal(user.uid, goal, todayKey);
    await refreshGoals();
    toast.success("Goal duplicated");
  };

  const handleToggleMs = async (ms: Milestone) => {
    if (!user) return;
    const nextDone = !ms.completed;
    await saveMilestone(user.uid, { ...ms, completed: nextDone });
    await refreshGoals();
    if (nextDone) {
      setCelebrateKey((k) => k + 1);
      toast.success("Milestone completed!");
    }
  };

  const handleAddMs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !msGoal || !msTitle.trim()) return;
    await saveMilestone(user.uid, {
      goalId: msGoal.id,
      title: msTitle.trim(),
      dueDate: msDueDate,
      completed: false,
      sortOrder: milestones.filter((m) => m.goalId === msGoal.id).length,
    });
    await refreshGoals();
    setMsTitle("");
    setMsGoal(null);
    toast.success("Milestone added");
  };

  const formatMetric = (goal: Goal, val: number) => {
    if (goal.type === "financial") return formatCurrency(val);
    if (goal.type === "percentage") return `${val}%`;
    if (goal.type === "boolean") return val >= 1 ? "Done" : "Pending";
    return `${formatNumber(val)}${goal.unit ? ` ${goal.unit}` : ""}`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <CelebrationBurst triggerKey={celebrateKey} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-gradient">My Goals</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Set the goals that matter to you and track them step by step.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          Add Goal
        </Button>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="paused">Paused</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Target}
          title={`No ${tab === "all" ? "" : tab} goals yet`}
          description="Track a number, savings target, checklist of steps, or a simple yes/no goal."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add Your First Goal
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((goal, idx) => {
            const pct = calculateGoalProgress(goal, milestones);
            const cat = categories.find((c) => c.id === goal.categoryId);
            const goalMs = milestones.filter((m) => m.goalId === goal.id);
            const pMeta = PRIORITY_META[goal.priority];

            return (
              <Card
                key={goal.id}
                className={`flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${
                  goal.status === "completed"
                    ? "card-gradient-success border-[#629543]/35"
                    : goal.status === "active"
                      ? "card-gradient-blue hover:border-[var(--border-strong)]"
                      : goal.status === "paused"
                        ? "opacity-85 border-amber-500/25"
                        : "opacity-65"
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {cat && (
                          <Badge variant="secondary" className="gap-1.5">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            {cat.name}
                          </Badge>
                        )}
                        <Badge variant="outline">{GOAL_TYPE_META[goal.type].label}</Badge>
                        <Badge variant={pMeta.badge}>{pMeta.label}</Badge>
                      </div>
                      <CardTitle className="text-base">{goal.name}</CardTitle>
                      {goal.description && (
                        <CardDescription className="line-clamp-2">
                          {goal.description}
                        </CardDescription>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={idx === 0}
                        onClick={() => void handleMove(goal, -1)}
                        title="Move up"
                        aria-label={`Move "${goal.name}" up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={idx === filtered.length - 1}
                        onClick={() => void handleMove(goal, 1)}
                        title="Move down"
                        aria-label={`Move "${goal.name}" down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(goal)}
                        title="Edit"
                        aria-label={`Edit "${goal.name}"`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void handleDuplicate(goal)}
                        title="Duplicate"
                        aria-label={`Duplicate "${goal.name}"`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          void handleStatusChange(
                            goal,
                            goal.status === "paused" ? "active" : "paused"
                          )
                        }
                        title={goal.status === "paused" ? "Resume" : "Pause"}
                        aria-label={goal.status === "paused" ? `Resume "${goal.name}"` : `Pause "${goal.name}"`}
                      >
                        {goal.status === "paused" ? (
                          <Play className="h-3.5 w-3.5" />
                        ) : (
                          <Pause className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          void handleStatusChange(
                            goal,
                            goal.status === "archived" ? "active" : "archived"
                          )
                        }
                        title={goal.status === "archived" ? "Restore" : "Archive"}
                        aria-label={goal.status === "archived" ? `Restore "${goal.name}"` : `Archive "${goal.name}"`}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-red-400/70 hover:text-red-400"
                        onClick={() => setDeleteTarget(goal)}
                        title="Delete"
                        aria-label={`Delete "${goal.name}"`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                      <span>
                        {goal.type === "project" && goalMs.length > 0
                          ? `${goalMs.filter((m) => m.completed).length} / ${goalMs.length} milestones`
                          : `${formatMetric(goal, goal.currentValue)} / ${formatMetric(goal, goal.targetValue)}`}
                      </span>
                      <span className="font-semibold text-[var(--success)]">{pct}%</span>
                    </div>
                    <Progress
                      value={pct}
                      indicatorColor={cat?.color || goal.color || "var(--accent)"}
                    />
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
                      <span>Deadline {formatShortDate(goal.deadline)}</span>
                      {goal.type !== "project" && (
                        <button
                          type="button"
                          onClick={() => {
                            setProgressGoal(goal);
                            setProgressVal(String(goal.currentValue));
                          }}
                          className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline cursor-pointer"
                        >
                          <TrendingUp className="h-3 w-3" />
                          Update progress
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Milestones */}
                  <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Flag className="h-3 w-3 text-[var(--accent)]" />
                        Milestones ({goalMs.filter((m) => m.completed).length}/{goalMs.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setMsGoal(goal)}
                        className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                    {goalMs.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-tertiary)]">
                        No milestones yet.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {goalMs.map((ms) => (
                          <li
                            key={ms.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => void handleToggleMs(ms)}
                              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  ms.completed
                                    ? "border-[var(--success)] bg-[var(--success)] text-[#042415]"
                                    : "border-[var(--border-strong)]"
                                }`}
                              >
                                {ms.completed && <Check className="h-2.5 w-2.5" />}
                              </span>
                              <span
                                className={`truncate ${
                                  ms.completed ? "line-through text-[var(--text-tertiary)]" : ""
                                }`}
                              >
                                {ms.title}
                              </span>
                            </button>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                                {formatShortDate(ms.dueDate)}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!user) return;
                                  await deleteMilestone(user.uid, ms.id);
                                  await refreshGoals();
                                }}
                                className="text-[var(--text-tertiary)] hover:text-red-400 cursor-pointer"
                                aria-label={`Delete step "${ms.title}"`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Goal Modal — progressive disclosure for effortless creation */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Goal" : "What would you like to achieve?"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Update your goal target, dates, or details."
                : "Give your goal a name that reminds you what you're working towards."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <FormField label="Goal title" htmlFor="g-name" required error={formError}>
              <Input
                id="g-name"
                placeholder="e.g. Read 20 books this year"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError("");
                }}
                aria-invalid={Boolean(formError)}
                required
              />
              {!editing && !name && (
                <InlineExampleChips examples={GOAL_EXAMPLES} onSelect={setName} />
              )}
            </FormField>

            <FormField
              label="Why does this matter to you?"
              htmlFor="g-desc"
              optional
              hint="Writing down your reason can help you stay focused when motivation is low."
            >
              <Textarea
                id="g-desc"
                rows={2}
                placeholder="Optional note to remind yourself why you started..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Start date" htmlFor="g-sd">
                <DatePicker
                  id="g-sd"
                  value={startDate}
                  onChange={setStartDate}
                  todayKey={todayKey}
                  dateFormat={settings.dateFormat}
                  weekStartDay={settings.weekStartDay}
                  maxDate={deadline || undefined}
                  label="Goal start date"
                />
              </FormField>
              <FormField label="Target date" htmlFor="g-dl" optional>
                <DatePicker
                  id="g-dl"
                  value={deadline}
                  onChange={setDeadline}
                  todayKey={todayKey}
                  dateFormat={settings.dateFormat}
                  weekStartDay={settings.weekStartDay}
                  minDate={startDate || undefined}
                  clearable
                  placeholder="No deadline"
                  label="Goal target date"
                />
              </FormField>
            </div>

            {!editing && (
              <FormDisclosure
                label="Break it into smaller steps"
                summary={
                  starterSteps.length > 0
                    ? `${starterSteps.length} step${starterSteps.length === 1 ? "" : "s"} added`
                    : "Optional — add milestones now or later"
                }
              >
                <p className="text-[11px] text-[var(--text-tertiary)]">
                  Big goals feel easier when you break them into smaller steps.
                </p>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g. Finish first chapter"
                    value={starterStepInput}
                    onChange={(e) => setStarterStepInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addStarterStep();
                      }
                    }}
                  />
                  <Button type="button" variant="secondary" onClick={addStarterStep}>
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
                {starterSteps.length > 0 && (
                  <ul className="space-y-1.5">
                    {starterSteps.map((s, idx) => (
                      <li
                        key={`${s}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs"
                      >
                        <span className="truncate">{s}</span>
                        <button
                          type="button"
                          aria-label={`Remove step ${s}`}
                          onClick={() =>
                            setStarterSteps((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[var(--text-tertiary)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </FormDisclosure>
            )}

            <FormDisclosure
              label="Tracking style & look"
              summary={`${GOAL_TYPE_META[type].label} · ${PRIORITY_META[priority].label} priority`}
              defaultOpen={Boolean(editing)}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="How to track">
                  <Select value={type} onValueChange={(v) => setType(v as GoalType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(GOAL_TYPE_META).map(([k, m]) => (
                        <SelectItem key={k} value={k}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Category" optional>
                  <Select value={categoryId} onValueChange={setCategoryId}>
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
              {type !== "boolean" && type !== "project" && (
                <div className="grid grid-cols-3 gap-2.5">
                  <FormField label="Start" htmlFor="g-start">
                    <Input id="g-start" type="number" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
                  </FormField>
                  <FormField label="Current" htmlFor="g-curr">
                    <Input id="g-curr" type="number" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
                  </FormField>
                  <FormField label="Target" htmlFor="g-target">
                    <Input id="g-target" type="number" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
                  </FormField>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Unit" htmlFor="g-unit" optional>
                  <Input id="g-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. books, km" />
                </FormField>
                <FormField label="Status">
                  <Select value={status} onValueChange={(v) => setStatus(v as GoalStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="paused">Paused</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <FormField label="Priority">
                <PrioritySelector value={priority} onChange={setPriority} />
              </FormField>
              <FormField label="Color">
                <ColorSelector swatches={PALETTE_SWATCHES} value={color} onChange={setColor} />
              </FormField>
              <FormField label="Notes" htmlFor="g-notes" optional>
                <Textarea id="g-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </FormField>
            </FormDisclosure>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)} disabled={savingGoal}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingGoal}>
                {savingGoal ? "Saving..." : editing ? "Save changes" : "Create my goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Progress Modal */}
      <Dialog open={Boolean(progressGoal)} onOpenChange={(o) => !o && setProgressGoal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Progress</DialogTitle>
            <DialogDescription>{progressGoal?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleProgressSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="pv">New Value ({progressGoal?.unit || "value"})</Label>
              <Input id="pv" type="number" step="any" value={progressVal} onChange={(e) => setProgressVal(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pn">Note (optional)</Label>
              <Input id="pn" value={progressNote} onChange={(e) => setProgressNote(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setProgressGoal(null)}>Cancel</Button>
              <Button type="submit" variant="success">Save Progress</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Milestone Modal */}
      <Dialog open={Boolean(msGoal)} onOpenChange={(o) => !o && setMsGoal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Milestone</DialogTitle>
            <DialogDescription>{msGoal?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddMs} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="mt">Milestone Title</Label>
              <Input id="mt" value={msTitle} onChange={(e) => setMsTitle(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="md">Due Date</Label>
              <DatePicker
                id="md"
                value={msDueDate}
                onChange={setMsDueDate}
                todayKey={todayKey}
                dateFormat={settings.dateFormat}
                weekStartDay={settings.weekStartDay}
                label="Milestone due date"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setMsGoal(null)}>Cancel</Button>
              <Button type="submit">Add Milestone</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete goal?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes &ldquo;{deleteTarget?.name}&rdquo;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!user || !deleteTarget) return;
                await deleteGoal(user.uid, deleteTarget.id);
                await refreshGoals();
                setDeleteTarget(null);
                toast.success("Goal deleted");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
