"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Target,
  CheckSquare,
  Repeat,
  Flag,
  Hash,
  FolderKanban,
  SlidersHorizontal,
  Plus,
  Trash2,
  Sun,
  Moon,
  Monitor,
  CheckCircle2,
} from "lucide-react";
import { useAuth, applyThemeClass } from "@/components/providers/auth-provider";
import {
  saveCategory,
  saveUserSettings,
  upsertUserProfile,
  createNotification,
  getUserProfile,
} from "@/lib/services/settings.service";
import { saveGoal } from "@/lib/services/goals.service";
import { saveActivity } from "@/lib/services/daily.service";
import { PALETTE_SWATCHES } from "@/lib/constants";
import type { GoalType, ThemeMode } from "@/lib/types";
import { addDaysToKey, detectBrowserTimezone, getTodayKey } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { TimeZoneSelector } from "@/components/ui/timezone-selector";
import { BrandLogo } from "@/components/brand/logo";
import { toast } from "sonner";

type TrackingOption =
  | "daily_activities"
  | "habits"
  | "milestones"
  | "numeric"
  | "project"
  | "custom";

const TRACKING_METHODS: Array<{
  id: TrackingOption;
  label: string;
  desc: string;
  icon: React.ElementType;
  goalType: GoalType;
}> = [
  { id: "daily_activities", label: "Daily Activities", desc: "Action items scheduled each day", icon: CheckSquare, goalType: "numeric" },
  { id: "habits", label: "Habits", desc: "Recurring routines with streaks", icon: Repeat, goalType: "counter" },
  { id: "milestones", label: "Milestones", desc: "Key checkpoints along the way", icon: Flag, goalType: "project" },
  { id: "numeric", label: "Numeric Progress", desc: "Count toward a target number", icon: Hash, goalType: "numeric" },
  { id: "project", label: "Project Progress", desc: "Measured by deliverables", icon: FolderKanban, goalType: "project" },
  { id: "custom", label: "Custom Tracking", desc: "Your own metric and unit", icon: SlidersHorizontal, goalType: "custom" },
];

export default function OnboardingPage() {
  const { user, profile, loading, configured, setProfileLocal } = useAuth();
  const router = useRouter();

  const [step, setStep] = React.useState(1);
  const [ambitionNote, setAmbitionNote] = React.useState("");
  const [goalName, setGoalName] = React.useState("");
  const [goalDesc, setGoalDesc] = React.useState("");
  const [categoryName, setCategoryName] = React.useState("");
  const [targetDate, setTargetDate] = React.useState("");
  const [targetValue, setTargetValue] = React.useState("");
  const [trackingMethod, setTrackingMethod] = React.useState<TrackingOption>("daily_activities");
  const [activitiesDraft, setActivitiesDraft] = React.useState<string[]>([]);
  const [activityInput, setActivityInput] = React.useState("");
  const [theme, setTheme] = React.useState<ThemeMode>("dark");
  const [timezone, setTimezone] = React.useState(() => detectBrowserTimezone());
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (loading) return;
    if (!configured || !user) {
      router.replace("/login");
      return;
    }
    if (profile?.onboardingCompleted) {
      router.replace("/dashboard");
    }
  }, [loading, configured, user, profile, router]);

  const addDraftActivity = () => {
    if (!activityInput.trim()) return;
    setActivitiesDraft((prev) => [...prev, activityInput.trim()]);
    setActivityInput("");
  };

  const markOnboardingDone = async () => {
    if (!user) return;
    const baseProfile = profile ?? (await getUserProfile(user.uid));
    const now = new Date().toISOString();
    const updatedProfile = {
      uid: user.uid,
      email: baseProfile?.email ?? user.email ?? "",
      displayName:
        baseProfile?.displayName || user.displayName || user.email?.split("@")[0] || "User",
      ...(baseProfile?.photoURL || user.photoURL
        ? { photoURL: baseProfile?.photoURL || user.photoURL || "" }
        : {}),
      onboardingCompleted: true,
      emailVerified: Boolean(user.emailVerified),
      createdAt:
        typeof baseProfile?.createdAt === "string" && baseProfile.createdAt
          ? baseProfile.createdAt
          : now,
      updatedAt: now,
      lastLoginAt: now,
    };
    await upsertUserProfile(updatedProfile);
    setProfileLocal(updatedProfile);
  };

  const handleSkipAll = async () => {
    if (!user) return;
    setSubmitting(true);
    try {
      await markOnboardingDone();
      toast.success("Setup skipped — you can customize everything in Settings.");
      router.replace("/dashboard");
    } catch (err) {
      console.error(err);
      toast.error("Could not skip setup. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = async () => {
    if (!user) return;
    setSubmitting(true);
    try {
      const todayKey = getTodayKey(timezone);
      let createdCategoryId = "";
      if (categoryName.trim()) {
        const cat = await saveCategory(user.uid, {
          name: categoryName.trim(),
          color: PALETTE_SWATCHES[0],
          sortOrder: 0,
        });
        createdCategoryId = cat.id;
      }

      let createdGoalId = "";
      if (goalName.trim()) {
        const methodMeta = TRACKING_METHODS.find((m) => m.id === trackingMethod);
        const goal = await saveGoal(user.uid, {
          name: goalName.trim(),
          description: goalDesc.trim() || ambitionNote.trim(),
          categoryId: createdCategoryId,
          type: methodMeta?.goalType ?? "numeric",
          unit: trackingMethod === "numeric" ? "units" : "",
          startValue: 0,
          targetValue: Number(targetValue) || (trackingMethod === "project" ? 5 : 100),
          currentValue: 0,
          startDate: todayKey,
          deadline: targetDate || addDaysToKey(todayKey, 90),
          priority: "high",
          status: "active",
          sortOrder: 0,
          history: [],
          color: PALETTE_SWATCHES[0],
          icon: "target",
        });
        createdGoalId = goal.id;
      }

      for (const title of activitiesDraft) {
        await saveActivity(user.uid, {
          title,
          goalId: createdGoalId,
          categoryId: createdCategoryId,
          date: todayKey,
          priority: "medium",
          weight: 1,
          status: "not_started",
          repeat: "none",
        });
      }

      await saveUserSettings(user.uid, {
        theme,
        timezone,
        tagline: ambitionNote.trim() || "Small daily execution compounds into lasting results.",
      });
      applyThemeClass(theme);

      await markOnboardingDone();

      try {
        await createNotification(user.uid, {
          title: "Welcome to Year One",
          message: "Your private workspace is ready. Customize anything anytime in Settings.",
          type: "info",
          href: "/dashboard",
        });
      } catch {
        // Non-blocking notification creation
      }

      toast.success("Your personalized workspace is ready!");
      router.replace("/dashboard");
    } catch (err) {
      console.error(err);
      toast.error("Could not finish setup. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) return null;

  const totalSteps = 6;
  const pct = Math.round((step / totalSteps) * 100);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl space-y-6">
        {/* Header / Progress */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <BrandLogo size="sm" />
            <span className="text-xs font-mono text-[var(--text-tertiary)] tabular-nums">
              Step {step} of {totalSteps}
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <Card className="p-6 sm:p-8">
          <CardContent className="p-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                {step === 1 && (
                  <>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h1 className="text-2xl font-semibold tracking-tight">
                        What would you like to accomplish?
                      </h1>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        Year One adapts to any ambition — career projects, creative work,
                        personal growth, learning, health, or anything you define. You are never
                        locked into predefined categories.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-ambition">Your focus (optional)</Label>
                      <Textarea
                        id="onb-ambition"
                        rows={3}
                        placeholder="Write a short sentence about what matters most right now..."
                        value={ambitionNote}
                        onChange={(e) => setAmbitionNote(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
                      <Target className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-xl font-semibold">Create your first goal</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Optional — you can skip and create goals anytime from My Goals.
                      </p>
                    </div>
                    <div className="space-y-3.5">
                      <div className="space-y-1.5">
                        <Label htmlFor="onb-gname">Goal name</Label>
                        <Input
                          id="onb-gname"
                          placeholder="Give your goal a clear, measurable title"
                          value={goalName}
                          onChange={(e) => setGoalName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="onb-gdesc">Description</Label>
                        <Textarea
                          id="onb-gdesc"
                          rows={2}
                          placeholder="Why does this goal matter to you?"
                          value={goalDesc}
                          onChange={(e) => setGoalDesc(e.target.value)}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-cat">Custom category (optional)</Label>
                          <Input
                            id="onb-cat"
                            placeholder="Create your own label"
                            value={categoryName}
                            onChange={(e) => setCategoryName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-date">Target date</Label>
                          <DatePicker
                            id="onb-date"
                            value={targetDate}
                            onChange={setTargetDate}
                            todayKey={getTodayKey(timezone)}
                            clearable
                            placeholder="Select target date"
                            label="Goal target date"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="onb-val">Target value (optional)</Label>
                        <Input
                          id="onb-val"
                          type="number"
                          placeholder="e.g. 100"
                          value={targetValue}
                          onChange={(e) => setTargetValue(e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <div className="space-y-1">
                      <h2 className="text-xl font-semibold">Select a tracking method</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Choose how you prefer to measure progress. Every goal can use its own type later.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {TRACKING_METHODS.map((m) => {
                        const Icon = m.icon;
                        const active = trackingMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setTrackingMethod(m.id)}
                            className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                              active
                                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 mt-0.5 shrink-0 ${
                                active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                              }`}
                            />
                            <div>
                              <p className="text-xs font-semibold">{m.label}</p>
                              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                {m.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {step === 4 && (
                  <>
                    <div className="space-y-1">
                      <h2 className="text-xl font-semibold">Add optional starting activities</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Schedule a few concrete actions for today, or skip for now.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add an activity for today..."
                        value={activityInput}
                        onChange={(e) => setActivityInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addDraftActivity();
                          }
                        }}
                      />
                      <Button type="button" variant="secondary" onClick={addDraftActivity}>
                        <Plus className="h-4 w-4" />
                        Add
                      </Button>
                    </div>
                    {activitiesDraft.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-6 text-center text-xs text-[var(--text-tertiary)]">
                        No starting activities added yet. You can add them anytime in Daily Tracker.
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {activitiesDraft.map((item, i) => (
                          <li
                            key={i}
                            className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs"
                          >
                            <span>{item}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setActivitiesDraft((prev) => prev.filter((_, idx) => idx !== i))
                              }
                              className="text-[var(--text-tertiary)] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}

                {step === 5 && (
                  <>
                    <div className="space-y-1">
                      <h2 className="text-xl font-semibold">Choose theme &amp; timezone</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Personalize your workspace appearance and daily clock.
                      </p>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Appearance</Label>
                        <div className="grid grid-cols-3 gap-2.5">
                          {(
                            [
                              { id: "dark", label: "Dark", icon: Moon },
                              { id: "light", label: "Light", icon: Sun },
                              { id: "system", label: "System", icon: Monitor },
                            ] as const
                          ).map((t) => {
                            const Icon = t.icon;
                            const active = theme === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  setTheme(t.id);
                                  applyThemeClass(t.id);
                                }}
                                className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                                }`}
                              >
                                <Icon className="h-4 w-4" />
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Timezone</Label>
                        <TimeZoneSelector value={timezone} onChange={setTimezone} />
                      </div>
                    </div>
                  </>
                )}

                {step === 6 && (
                  <div className="text-center space-y-4 py-2">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="text-2xl font-semibold">Ready to launch</h2>
                      <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
                        We&apos;ll generate your private dashboard with{" "}
                        {goalName.trim() ? `your goal "${goalName.trim()}"` : "a clean slate"}
                        {activitiesDraft.length > 0
                          ? ` and ${activitiesDraft.length} scheduled activit${activitiesDraft.length === 1 ? "y" : "ies"}`
                          : ""}
                        . Everything can be adjusted anytime in Settings.
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Footer Controls */}
            <div className="mt-8 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div>
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep((s) => s - 1)}
                    disabled={submitting}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleSkipAll}
                    disabled={submitting}
                  >
                    {submitting ? "Skipping..." : "Skip setup"}
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {step >= 2 && step <= 4 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep((s) => s + 1)}
                  >
                    Skip
                  </Button>
                )}
                {step < totalSteps ? (
                  <Button type="button" size="sm" onClick={() => setStep((s) => s + 1)}>
                    Continue
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    onClick={handleFinish}
                    disabled={submitting}
                  >
                    {submitting ? "Generating..." : "Open Dashboard"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
