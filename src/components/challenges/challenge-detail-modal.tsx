"use client";

import * as React from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Info,
  Link2,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Trophy,
} from "lucide-react";
import type {
  ChallengeTemplate,
  DateFormatPreference,
  Habit,
  TimeFormatPreference,
  WeekStartDay,
} from "@/lib/types";
import {
  CHALLENGE_CATEGORY_META,
  CHALLENGE_DIFFICULTY_META,
  MISSED_DAY_POLICY_META,
  REQUIREMENT_TYPE_META,
} from "@/lib/challenges/templates";
import { ChallengeIcon } from "./challenge-icon";
import { addDaysToKey, cn, formatDateWithPreference } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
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

interface ChallengeDetailModalProps {
  template: ChallengeTemplate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habits: Habit[];
  todayKey: string;
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  weekStartDay: WeekStartDay;
  timezone: string;
  onStart: (params: {
    template: ChallengeTemplate;
    startDate: string;
    habitLinks: Record<string, string>;
    remindersEnabled: boolean;
    reminderTime: string;
    notificationsEnabled: boolean;
  }) => Promise<void>;
}

export function ChallengeDetailModal({
  template,
  open,
  onOpenChange,
  habits,
  todayKey,
  dateFormat,
  timeFormat,
  weekStartDay,
  timezone,
  onStart,
}: ChallengeDetailModalProps) {
  const [step, setStep] = React.useState<"overview" | "confirm">("overview");
  const [startDate, setStartDate] = React.useState(todayKey);
  const [remindersEnabled, setRemindersEnabled] = React.useState(true);
  const [reminderTime, setReminderTime] = React.useState("08:00");
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [habitLinks, setHabitLinks] = React.useState<Record<string, string>>({});
  const [rulesAccepted, setRulesAccepted] = React.useState(false);
  const [starting, setStarting] = React.useState(false);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setStep("overview");
      setRulesAccepted(false);
      setHabitLinks({});
      setStartDate(todayKey);
    }
    onOpenChange(next);
  };

  if (!template) return null;

  const catMeta = CHALLENGE_CATEGORY_META[template.category];
  const diffMeta = CHALLENGE_DIFFICULTY_META[template.difficulty];
  const policyMeta = MISSED_DAY_POLICY_META[template.missedDayPolicy];
  const activeHabits = habits.filter((h) => !h.archived);
  const estimatedEnd = addDaysToKey(startDate || todayKey, template.durationDays - 1);

  const handleConfirmStart = async () => {
    if (!rulesAccepted) return;
    setStarting(true);
    try {
      await onStart({
        template,
        startDate: startDate || todayKey,
        habitLinks,
        remindersEnabled,
        reminderTime,
        notificationsEnabled,
      });
      handleOpenChange(false);
    } finally {
      setStarting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden max-h-[90vh] flex flex-col gap-0">
        {/* Hero Cover */}
        <div
          className="relative px-5 sm:px-6 pt-6 pb-5 border-b border-[var(--border-subtle)] shrink-0"
          style={{
            background: `radial-gradient(120% 100% at 95% 0%, ${template.color}30 0%, rgba(25,25,182,0.08) 55%, transparent 100%), var(--bg-secondary)`,
          }}
        >
          <div className="flex items-start gap-4 pr-7">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 shadow-lg"
              style={{
                backgroundColor: `${template.color}28`,
                color: template.color,
              }}
            >
              <ChallengeIcon name={template.icon} className="h-6 w-6" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={diffMeta.badge}>{diffMeta.label}</Badge>
                <Badge variant="outline" className="gap-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: catMeta.color }}
                  />
                  {catMeta.label}
                </Badge>
                {template.isOfficialRules && (
                  <Badge variant="accent" className="text-[10px]">
                    Official Rules
                  </Badge>
                )}
                {template.adaptationLabel && !template.isOfficialRules && (
                  <Badge variant="secondary" className="text-[10px]">
                    {template.adaptationLabel}
                  </Badge>
                )}
              </div>
              <DialogHeader className="text-left space-y-1">
                <DialogTitle className="text-xl sm:text-2xl font-semibold tracking-tight">
                  {template.name}
                </DialogTitle>
                <DialogDescription className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {template.description}
                </DialogDescription>
              </DialogHeader>
            </div>
          </div>

          {/* Quick stats bar */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
              {template.durationDays} days
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" />
              {template.requirements.length} daily requirements
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              {policyMeta.label}
              {template.missedDayPolicy === "limited_misses" && template.maxMissedDays
                ? ` (${template.maxMissedDays} max)`
                : ""}
            </span>
            {template.allowRestDays && (
              <span className="inline-flex items-center gap-1.5 text-[var(--success)]">
                <Sparkles className="h-3.5 w-3.5" />
                {template.restDaysPerWeek ?? 1} rest day/week allowed
              </span>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 sm:px-6 py-5 space-y-5 flex-1">
          {step === "overview" ? (
            <>
              {/* Strict / Missed-Day Policy Callout */}
              <div
                className={cn(
                  "rounded-xl border p-3.5 text-xs space-y-1",
                  template.missedDayPolicy === "restart_day_1"
                    ? "border-red-500/35 bg-red-500/10"
                    : "border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
                )}
              >
                <p
                  className={cn(
                    "font-semibold flex items-center gap-1.5",
                    template.missedDayPolicy === "restart_day_1"
                      ? "text-red-400"
                      : "text-[var(--text-primary)]"
                  )}
                >
                  {template.missedDayPolicy === "restart_day_1" ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-[var(--accent)]" />
                  )}
                  Missed-Day Policy: {policyMeta.label}
                </p>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {template.missedDayPolicy === "custom" && template.customPolicyNote
                    ? template.customPolicyNote
                    : policyMeta.description}
                </p>
              </div>

              {/* Daily Requirements */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                  <ListChecks className="h-3.5 w-3.5" />
                  Daily Requirements ({template.requirements.length})
                </h3>
                <div className="space-y-2">
                  {template.requirements.map((req) => {
                    const tMeta = REQUIREMENT_TYPE_META[req.type];
                    return (
                      <div
                        key={req.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs font-medium text-[var(--text-primary)]">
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
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-0.5">
                          <Badge variant="outline" className="text-[10px]">
                            {tMeta.label}
                          </Badge>
                          {req.target ? (
                            <span className="font-mono text-[10px] text-[var(--text-tertiary)]">
                              {req.target} {req.unit || ""}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Full Rules */}
              {template.rules.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                    Full Rules
                  </h3>
                  <ul className="space-y-1.5">
                    {template.rules.map((rule, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-[var(--text-secondary)]"
                      >
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[10px] font-mono text-[var(--accent)]">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{rule}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Objectives & Preparation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {template.objectives.length > 0 && (
                  <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-3.5 space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                      <Trophy className="h-3.5 w-3.5 text-[var(--success)]" />
                      Objectives
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                      {template.objectives.map((obj, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <Check className="h-3 w-3 mt-0.5 shrink-0 text-[var(--success)]" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {template.preparation.length > 0 && (
                  <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-3.5 space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
                      <ClipboardCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Before You Start
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                      {template.preparation.map((prep, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                          <span>{prep}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              {/* Completion Criteria */}
              {template.completionCriteria && (
                <section className="text-xs space-y-1">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Completion Criteria
                  </p>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    {template.completionCriteria}
                  </p>
                </section>
              )}

              {/* Safety Note */}
              {template.safetyNote && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-[11px] leading-relaxed text-amber-200/90 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <p className="text-[var(--text-secondary)]">{template.safetyNote}</p>
                </div>
              )}
            </>
          ) : (
            /* Confirmation Step */
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="chg-start">Start Date</Label>
                  <DatePicker
                    id="chg-start"
                    value={startDate}
                    onChange={setStartDate}
                    todayKey={todayKey}
                    dateFormat={dateFormat}
                    weekStartDay={weekStartDay}
                    label="Challenge start date"
                  />
                  <p className="text-[11px] text-[var(--text-tertiary)] font-mono">
                    Ends {formatDateWithPreference(estimatedEnd, dateFormat)}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="chg-rem-time">Daily Reminder Time</Label>
                  <TimePicker
                    id="chg-rem-time"
                    value={reminderTime}
                    onChange={setReminderTime}
                    timeFormat={timeFormat}
                    timezone={timezone}
                    clearable
                  />
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Timezone: {timezone}
                  </p>
                </div>
              </div>

              {/* Reminders & Notifications */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[var(--accent)]" />
                    <div>
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        Daily reminders
                      </p>
                      <p className="text-[10px] text-[var(--text-tertiary)]">
                        Surface reminder time in your challenge dashboard.
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={remindersEnabled}
                    onCheckedChange={setRemindersEnabled}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-primary)]">
                      Milestone notifications
                    </p>
                    <p className="text-[10px] text-[var(--text-tertiary)]">
                      Celebrate streaks, milestones, and completion.
                    </p>
                  </div>
                  <Switch
                    checked={notificationsEnabled}
                    onCheckedChange={setNotificationsEnabled}
                  />
                </div>
              </div>

              {/* Optional Habit Linking (no duplicate habits created!) */}
              {activeHabits.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      Sync with existing habits (optional)
                    </h3>
                  </div>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Link requirements to habits you already track so completions sync automatically without creating duplicates.
                  </p>
                  <div className="space-y-2">
                    {template.requirements.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2"
                      >
                        <span className="text-xs text-[var(--text-primary)] truncate">
                          {req.title}
                        </span>
                        <Select
                          value={habitLinks[req.id] || "none"}
                          onValueChange={(val) =>
                            setHabitLinks((prev) => {
                              const next = { ...prev };
                              if (val === "none") delete next[req.id];
                              else next[req.id] = val;
                              return next;
                            })
                          }
                        >
                          <SelectTrigger className="h-8 w-full sm:w-44 text-[11px]">
                            <SelectValue placeholder="Keep standalone" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Keep standalone</SelectItem>
                            {activeHabits.map((h) => (
                              <SelectItem key={h.id} value={h.id}>
                                {h.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Commitment Confirmation */}
              <button
                type="button"
                role="checkbox"
                aria-checked={rulesAccepted}
                onClick={() => setRulesAccepted((v) => !v)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                  rulesAccepted
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                    rulesAccepted
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-strong)]"
                  )}
                >
                  {rulesAccepted && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>
                <span className="text-xs leading-relaxed text-[var(--text-primary)]">
                  I have reviewed all {template.rules.length} rules and the{" "}
                  <strong>{policyMeta.label}</strong> missed-day policy
                  {template.missedDayPolicy === "restart_day_1"
                    ? " (I understand a missed day resets this attempt to Day 1)"
                    : ""}
                  . I&apos;m ready to commit to Day 1.
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <DialogFooter className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 px-5 sm:px-6 py-3.5 shrink-0">
          {step === "overview" ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => setStep("confirm")}
                className="gap-1.5"
              >
                <Flame className="h-3.5 w-3.5" />
                Start Challenge
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => setStep("overview")}>
                Back to Rules
              </Button>
              <Button
                size="sm"
                variant="success"
                disabled={!rulesAccepted || starting}
                onClick={() => void handleConfirmStart()}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {starting ? "Starting..." : "Confirm & Begin Day 1"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
