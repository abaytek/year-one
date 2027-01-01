"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  History,
  Link2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import type {
  ChallengeDailyLog,
  ChallengeDayStatus,
  ChallengeRequirement,
  DateFormatPreference,
  Habit,
  RequirementCompletion,
  TimeFormatPreference,
  UserChallenge,
} from "@/lib/types";
import {
  CHALLENGE_DIFFICULTY_META,
  MISSED_DAY_POLICY_META,
} from "@/lib/challenges/templates";
import { ChallengeIcon } from "./challenge-icon";
import {
  compressImageToDataUrl,
  computeChallengeStats,
  computeDayCompletionPercent,
  isRequirementComplete,
} from "@/lib/services/challenges.service";
import { cn, formatDateWithPreference, formatShortDate, formatTimeDisplay } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  CelebrationBurst,
  CircularProgress,
} from "@/components/ui/motion-primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

function formatDurationMMSS(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const DAY_STATUS_STYLES: Record<ChallengeDayStatus, string> = {
  completed: "bg-[var(--success)] text-white border-transparent",
  in_progress:
    "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)] ring-1 ring-[var(--accent)]/40",
  missed: "bg-red-500/15 text-red-400 border-red-500/35",
  rest: "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-dashed border-[var(--border-strong)]",
  upcoming: "bg-[var(--bg-secondary)]/60 text-[var(--text-tertiary)] border-[var(--border-subtle)]",
};

interface RequirementCardProps {
  req: ChallengeRequirement;
  entry?: RequirementCompletion;
  linkedHabitName?: string;
  disabled?: boolean;
  onUpdate: (update: RequirementCompletion) => Promise<void>;
}

function RequirementCard({
  req,
  entry,
  linkedHabitName,
  disabled = false,
  onUpdate,
}: RequirementCardProps) {
  const completed = isRequirementComplete(req, entry);
  const [numericDraft, setNumericDraft] = React.useState(String(entry?.value ?? 0));
  const [textDraft, setTextDraft] = React.useState(entry?.textValue ?? entry?.note ?? "");
  const [timerRunning, setTimerRunning] = React.useState(false);
  const [elapsedSec, setElapsedSec] = React.useState(entry?.durationSeconds ?? 0);
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Tick timer live while running
  React.useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const target = req.target ?? 0;
  const pct =
    req.type === "numeric" || req.type === "quantity"
      ? target > 0
        ? Math.min(100, Math.round(((entry?.value ?? 0) / target) * 100))
        : completed
          ? 100
          : 0
      : req.type === "duration"
        ? target > 0
          ? Math.min(100, Math.round((elapsedSec / (target * 60)) * 100))
          : completed
            ? 100
            : 0
        : completed
          ? 100
          : 0;

  const handleSaveTimer = async (forceDone = false) => {
    setTimerRunning(false);
    const targetSec = target * 60;
    const done = forceDone || (targetSec > 0 ? elapsedSec >= targetSec : elapsedSec > 0);
    await onUpdate({
      ...entry,
      completed: done,
      durationSeconds: elapsedSec,
    });
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await onUpdate({ ...entry, completed: true, photoUrl: dataUrl });
      toast.success("Progress photo saved");
    } catch {
      toast.error("Could not process image. Try a smaller photo.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div
      className={cn(
        "rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-all",
        completed
          ? "border-[var(--success)]/45 bg-[var(--success-soft)]/25"
          : "border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            disabled={disabled}
            onClick={() => void onUpdate({ ...entry, completed: !completed })}
            aria-label={completed ? `Mark "${req.title}" incomplete` : `Mark "${req.title}" complete`}
            className={cn(
              "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all cursor-pointer disabled:opacity-50",
              completed
                ? "border-[var(--success)] bg-[var(--success)] text-white"
                : "border-[var(--border-strong)] hover:border-[var(--accent)]"
            )}
          >
            {completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </button>

          <div className="min-w-0 space-y-0.5">
            <p
              className={cn(
                "text-xs sm:text-[13px] font-medium leading-snug",
                completed ? "text-[var(--text-primary)]" : "text-[var(--text-primary)]"
              )}
            >
              {req.title}
              {!req.required && (
                <span className="ml-1.5 text-[10px] font-normal text-[var(--text-tertiary)]">
                  (optional)
                </span>
              )}
            </p>
            {req.description && (
              <p className="text-[11px] text-[var(--text-tertiary)]">
                {req.description}
              </p>
            )}
            {linkedHabitName && (
              <span className="inline-flex items-center gap-1 text-[10px] text-[var(--accent)]">
                <Link2 className="h-2.5 w-2.5" />
                Synced with {linkedHabitName}
              </span>
            )}
          </div>
        </div>

        <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-[var(--text-tertiary)]">
          {completed ? (
            <span className="text-[var(--success)]">Done</span>
          ) : (
            `${pct}%`
          )}
        </span>
      </div>

      {/* Specialized Tracking Controls */}
      {req.type === "numeric" && (
        <div className="space-y-2 pl-8">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="number"
              min="0"
              disabled={disabled}
              value={numericDraft}
              onChange={(e) => setNumericDraft(e.target.value)}
              className="h-8 w-24 text-xs font-mono"
            />
            <span className="text-xs text-[var(--text-tertiary)] font-mono">
              / {target} {req.unit || ""}
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled}
              className="h-8 px-2.5 text-[11px]"
              onClick={() => {
                const v = Math.max(0, Number(numericDraft) || 0);
                void onUpdate({
                  ...entry,
                  value: v,
                  completed: target > 0 ? v >= target : v > 0,
                });
              }}
            >
              <Save className="h-3 w-3" />
              Save
            </Button>
          </div>
          {target > 0 && (
            <Progress value={pct} variant={completed ? "success" : "brand"} className="h-1.5" />
          )}
        </div>
      )}

      {req.type === "quantity" && (
        <div className="space-y-2 pl-8">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="icon-sm"
              variant="secondary"
              disabled={disabled || (entry?.value ?? 0) <= 0}
              onClick={() => {
                const next = Math.max(0, (entry?.value ?? 0) - 1);
                void onUpdate({
                  ...entry,
                  value: next,
                  completed: target > 0 ? next >= target : next > 0,
                });
              }}
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
            <span className="min-w-[84px] text-center font-mono text-sm font-semibold tabular-nums">
              {entry?.value ?? 0}
              {target > 0 ? (
                <span className="text-[var(--text-tertiary)] font-normal">
                  {" "}
                  / {target} {req.unit || ""}
                </span>
              ) : (
                <span className="text-[var(--text-tertiary)] font-normal">
                  {" "}
                  {req.unit || ""}
                </span>
              )}
            </span>
            <Button
              type="button"
              size="icon-sm"
              variant="secondary"
              disabled={disabled}
              onClick={() => {
                const next = (entry?.value ?? 0) + 1;
                void onUpdate({
                  ...entry,
                  value: next,
                  completed: target > 0 ? next >= target : next > 0,
                });
              }}
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
          {target > 0 && (
            <Progress value={pct} variant={completed ? "success" : "brand"} className="h-1.5" />
          )}
        </div>
      )}

      {req.type === "duration" && (
        <div className="space-y-2 pl-8">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 font-mono text-xs font-semibold tabular-nums">
              <Clock className="h-3 w-3 text-[var(--accent)]" />
              {formatDurationMMSS(elapsedSec)}
              {target > 0 && (
                <span className="text-[var(--text-tertiary)] font-normal">
                  / {target}:00
                </span>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant={timerRunning ? "secondary" : "default"}
              disabled={disabled}
              className="h-8 px-2.5 text-[11px]"
              onClick={() => setTimerRunning((r) => !r)}
            >
              {timerRunning ? (
                <>
                  <Pause className="h-3 w-3" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  Start
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              className="h-8 px-2.5 text-[11px]"
              onClick={() => void handleSaveTimer(false)}
            >
              <Save className="h-3 w-3" />
              Save
            </Button>
            {elapsedSec > 0 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSec(0);
                }}
                className="text-[11px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          {target > 0 && (
            <Progress value={pct} variant={completed ? "success" : "brand"} className="h-1.5" />
          )}
        </div>
      )}

      {(req.type === "text" || req.type === "note") && (
        <div className="space-y-2 pl-8">
          {req.type === "text" ? (
            <div className="flex gap-2">
              <Input
                disabled={disabled}
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder="Write confirmation..."
                className="h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={disabled || !textDraft.trim()}
                className="h-8 px-2.5 text-[11px]"
                onClick={() =>
                  void onUpdate({
                    ...entry,
                    textValue: textDraft.trim(),
                    completed: Boolean(textDraft.trim()),
                  })
                }
              >
                Save
              </Button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Textarea
                disabled={disabled}
                rows={2}
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder="Log your reflection or notes..."
                className="text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={disabled}
                className="h-7 px-2.5 text-[11px]"
                onClick={() =>
                  void onUpdate({
                    ...entry,
                    note: textDraft.trim(),
                    completed: Boolean(textDraft.trim()),
                  })
                }
              >
                <Save className="h-3 w-3" />
                Save note
              </Button>
            </div>
          )}
        </div>
      )}

      {req.type === "photo" && (
        <div className="space-y-2 pl-8">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handlePhotoSelect(e)}
          />
          {entry?.photoUrl ? (
            <div className="relative inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={entry.photoUrl}
                alt={req.title}
                className="h-24 w-24 rounded-xl object-cover border border-[var(--border-subtle)]"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() =>
                    void onUpdate({ ...entry, photoUrl: undefined, completed: false })
                  }
                  aria-label="Remove photo"
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled || uploading}
              onClick={() => fileRef.current?.click()}
              className="h-8 text-[11px]"
            >
              <Camera className="h-3.5 w-3.5" />
              {uploading ? "Compressing..." : "Upload photo evidence"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

interface ActiveChallengeDashboardProps {
  challenge: UserChallenge;
  logs: ChallengeDailyLog[];
  habits: Habit[];
  todayKey: string;
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  onBack: () => void;
  onUpdateRequirement: (
    challenge: UserChallenge,
    date: string,
    requirementId: string,
    update: RequirementCompletion
  ) => Promise<void>;
  onToggleRestDay: (challenge: UserChallenge, date: string, isRest: boolean) => Promise<void>;
  onRestart: (challenge: UserChallenge, reason: "missed_day" | "manual_restart") => Promise<void>;
  onTogglePause: (challenge: UserChallenge) => Promise<void>;
  onArchive: (challenge: UserChallenge) => Promise<void>;
  onDelete: (challenge: UserChallenge) => Promise<void>;
}

export function ActiveChallengeDashboard({
  challenge,
  logs,
  habits,
  todayKey,
  dateFormat,
  timeFormat,
  onBack,
  onUpdateRequirement,
  onToggleRestDay,
  onRestart,
  onTogglePause,
  onArchive,
  onDelete,
}: ActiveChallengeDashboardProps) {
  const [inspectDate, setInspectDate] = React.useState<string | null>(null);
  const [celebrateKey, setCelebrateKey] = React.useState(0);

  const diffMeta = CHALLENGE_DIFFICULTY_META[challenge.difficulty];
  const policyMeta = MISSED_DAY_POLICY_META[challenge.missedDayPolicy];
  const habitMap = React.useMemo(
    () => new Map(habits.map((h) => [h.id, h])),
    [habits]
  );

  const stats = React.useMemo(
    () => computeChallengeStats(challenge, logs, todayKey),
    [challenge, logs, todayKey]
  );

  const todayLog = stats.dayStatuses.find((d) => d.date === todayKey)?.log;
  const todayIsRest = todayLog?.status === "rest";
  const todayPercent = todayIsRest
    ? 100
    : computeDayCompletionPercent(challenge.requirements, todayLog?.entries ?? {});
  const remainingReqs = challenge.requirements.filter(
    (r) => r.required && !isRequirementComplete(r, todayLog?.entries?.[r.id])
  ).length;

  const inspectedDay = inspectDate
    ? stats.dayStatuses.find((d) => d.date === inspectDate)
    : undefined;

  const handleRequirementUpdate = async (
    reqId: string,
    update: RequirementCompletion
  ) => {
    const prevComplete = todayLog?.status === "completed";
    await onUpdateRequirement(challenge, todayKey, reqId, update);
    // Slight celebratory burst if completing today's final requirement
    const simulated = { ...(todayLog?.entries ?? {}), [reqId]: update };
    const nextPct = computeDayCompletionPercent(challenge.requirements, simulated);
    if (!prevComplete && nextPct === 100) {
      setCelebrateKey((k) => k + 1);
      const hitMilestone = challenge.milestones.find(
        (m) => m.day === stats.currentDayNumber
      );
      toast.success(
        hitMilestone
          ? `Milestone reached: ${hitMilestone.title}!`
          : `Day ${stats.currentDayNumber} completed!`
      );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <CelebrationBurst triggerKey={celebrateKey} />

      {/* Top Navigation & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Challenges
        </Button>

        <div className="flex flex-wrap items-center gap-1.5">
          {challenge.allowRestDays && challenge.status === "active" && (
            <Button
              variant={todayIsRest ? "default" : "secondary"}
              size="sm"
              onClick={() =>
                void onToggleRestDay(challenge, todayKey, !todayIsRest)
              }
            >
              <Coffee className="h-3.5 w-3.5" />
              {todayIsRest ? "Rest Day" : "Take Rest"}
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void onTogglePause(challenge)}
          >
            {challenge.status === "paused" ? (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </>
            )}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm">
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Restart {challenge.name} from Day 1?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your current attempt (#{challenge.attemptNumber}) with{" "}
                  {stats.completedDays} completed days will be safely preserved in Attempt History.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => void onRestart(challenge, "manual_restart")}
                >
                  Restart Day 1
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => void onArchive(challenge)}
            title="Archive challenge"
            aria-label="Archive challenge"
          >
            <Archive className="h-4 w-4" />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-red-400/80 hover:text-red-400"
                title="Delete challenge"
                aria-label="Delete challenge"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {challenge.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes this active challenge instance. Your existing synced habits remain untouched.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void onDelete(challenge)}>
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Hero Summary Card */}
      <div
        className="rounded-2xl border border-[var(--border-subtle)] gradient-border p-5 sm:p-6"
        style={{
          background: `radial-gradient(120% 95% at 100% 0%, ${challenge.color}26 0%, rgba(25,25,182,0.08) 55%, transparent 100%), var(--bg-card)`,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${challenge.color}26`,
                  color: challenge.color,
                }}
              >
                <ChallengeIcon name={challenge.icon} className="h-5 w-5" />
              </div>
              <Badge variant={diffMeta.badge}>{diffMeta.label}</Badge>
              <Badge variant="outline" className="capitalize">
                {challenge.status}
              </Badge>
              {challenge.attemptNumber > 1 && (
                <Badge variant="accent" className="font-mono">
                  Attempt #{challenge.attemptNumber}
                </Badge>
              )}
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                Day {stats.currentDayNumber}{" "}
                <span className="text-[var(--text-tertiary)] font-normal">
                  of {challenge.durationDays}
                </span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {challenge.name} ·{" "}
                {formatDateWithPreference(challenge.startDate, dateFormat)} →{" "}
                {formatDateWithPreference(challenge.estimatedEndDate, dateFormat)}
                {challenge.remindersEnabled && challenge.reminderTime
                  ? ` · Reminder ${formatTimeDisplay(challenge.reminderTime, timeFormat)}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--success)]">
                <Flame className="h-3.5 w-3.5" />
                {stats.currentStreak}d streak
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">
                  {stats.completedDays}
                </strong>{" "}
                days done
              </span>
              {stats.missedDays > 0 && (
                <span className="font-mono tabular-nums text-red-400">
                  {stats.missedDays} missed
                </span>
              )}
              <span className="text-[var(--text-tertiary)]">
                {remainingReqs === 0
                  ? "Today complete"
                  : `${remainingReqs} remaining today`}
              </span>
            </div>
          </div>

          <CircularProgress
            value={stats.overallProgressPercent}
            size={88}
            strokeWidth={7}
            sublabel="overall"
            id={`chg-ring-${challenge.id}`}
          />
        </div>
      </div>

      {/* Missed-Day Policy Alert Banner */}
      {stats.policyTriggered && stats.policyActionLabel && (
        <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-red-400">
                {stats.policyActionLabel}
              </p>
              <p className="text-[var(--text-secondary)]">
                Policy: <strong>{policyMeta.label}</strong>. Missed date(s):{" "}
                <span className="font-mono">
                  {stats.missedDates.slice(-3).map(formatShortDate).join(", ")}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {challenge.missedDayPolicy === "pause" && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void onTogglePause(challenge)}
              >
                Pause Challenge
              </Button>
            )}
            <Button
              size="sm"
              variant="destructive"
              onClick={() => void onRestart(challenge, "missed_day")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart Day 1
            </Button>
          </div>
        </div>
      )}

      {/* Today's Requirements + Calendar Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Today&apos;s Requirements ({formatShortDate(todayKey)})
            </h3>
            <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
              {todayPercent}%
            </span>
          </div>
          <Progress
            value={todayPercent}
            variant={todayPercent === 100 ? "success" : "brand"}
            className="h-2"
          />

          {todayIsRest ? (
            <Card className="p-6 text-center space-y-2">
              <Coffee className="h-8 w-8 mx-auto text-[var(--accent)]" />
              <p className="text-sm font-semibold">Scheduled Rest Day</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Rest is allowed under this challenge&apos;s rules — your streak is protected.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {challenge.requirements.map((req) => {
                const linkedHabitId = challenge.habitLinks?.[req.id];
                const linkedHabitName = linkedHabitId
                  ? habitMap.get(linkedHabitId)?.name
                  : undefined;
                return (
                  <RequirementCard
                    key={`${challenge.id}-${challenge.attemptNumber}-${todayKey}-${req.id}`}
                    req={req}
                    entry={todayLog?.entries?.[req.id]}
                    linkedHabitName={linkedHabitName}
                    disabled={challenge.status === "paused" || challenge.status === "archived"}
                    onUpdate={(upd) => handleRequirementUpdate(req.id, upd)}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Calendar, Milestones, Attempt History */}
        <div className="lg:col-span-5 space-y-4">
          {/* Challenge Calendar Grid */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--accent)]" />
                Challenge Calendar
              </CardTitle>
              <CardDescription>
                Tap any day to inspect recorded requirements.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-7 gap-1.5">
                {stats.dayStatuses.map((ds) => (
                  <button
                    key={ds.dayNumber}
                    type="button"
                    onClick={() => setInspectDate(ds.date)}
                    title={`Day ${ds.dayNumber} (${ds.date}) — ${ds.status.replace("_", " ")}`}
                    className={cn(
                      "aspect-square rounded-lg border flex items-center justify-center font-mono text-[10px] font-medium transition-transform hover:scale-105 cursor-pointer",
                      DAY_STATUS_STYLES[ds.status]
                    )}
                  >
                    {ds.dayNumber}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[var(--text-tertiary)] pt-1">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[var(--success)]" /> Completed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[var(--accent)]" /> Today
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-red-500/50" /> Missed
                </span>
                {challenge.allowRestDays && (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm border border-dashed border-[var(--border-strong)]" /> Rest
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Milestones */}
          {challenge.milestones.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-[var(--success)]" />
                  Milestones
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {challenge.milestones.map((ms) => {
                  const reached = stats.completedDays >= ms.day;
                  return (
                    <div
                      key={ms.day}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs",
                        reached
                          ? "border-[var(--success)]/40 bg-[var(--success-soft)]/30"
                          : "border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-semibold",
                          reached
                            ? "bg-[var(--success)] text-white"
                            : "bg-[var(--bg-elevated)] text-[var(--text-tertiary)]"
                        )}
                      >
                        {reached ? <CheckCircle2 className="h-3.5 w-3.5" /> : ms.day}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[var(--text-primary)] truncate">
                          {ms.title}
                        </p>
                        <p className="text-[10px] text-[var(--text-tertiary)]">
                          Day {ms.day}
                          {ms.description ? ` · ${ms.description}` : ""}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Attempt History */}
          {challenge.attempts.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <History className="h-4 w-4 text-[var(--accent)]" />
                  Attempt History ({challenge.attempts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[...challenge.attempts].reverse().map((att) => (
                  <div
                    key={att.attemptNumber}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium">Attempt #{att.attemptNumber}</p>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                        {formatShortDate(att.startDate)} → {formatShortDate(att.endDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold text-[var(--text-primary)]">
                        {att.completedDays}/{att.totalDays}d
                      </p>
                      <p className="text-[10px] capitalize text-[var(--text-tertiary)]">
                        {att.reason.replace("_", " ")}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Day Inspector Dialog */}
      <Dialog open={Boolean(inspectDate)} onOpenChange={(o) => !o && setInspectDate(null)}>
        <DialogContent className="max-w-md">
          {inspectedDay && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  Day {inspectedDay.dayNumber}
                  <Badge variant="outline" className="capitalize">
                    {inspectedDay.status.replace("_", " ")}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  {formatDateWithPreference(inspectedDay.date, dateFormat)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto">
                {challenge.requirements.map((req) => {
                  const e = inspectedDay.log?.entries?.[req.id];
                  const done = isRequirementComplete(req, e);
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{req.title}</span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />
                        ) : (
                          <span className="text-[10px] text-[var(--text-tertiary)]">—</span>
                        )}
                      </div>
                      {e?.value !== undefined && (
                        <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                          Recorded: {e.value} {req.unit || ""}
                        </p>
                      )}
                      {e?.durationSeconds !== undefined && e.durationSeconds > 0 && (
                        <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                          Duration: {formatDurationMMSS(e.durationSeconds)}
                        </p>
                      )}
                      {(e?.textValue || e?.note) && (
                        <p className="text-[11px] text-[var(--text-secondary)] italic">
                          &ldquo;{e.textValue || e.note}&rdquo;
                        </p>
                      )}
                      {e?.photoUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={e.photoUrl}
                          alt={req.title}
                          className="h-28 w-28 rounded-lg object-cover border border-[var(--border-subtle)]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
