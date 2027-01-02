"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Flame, SlidersHorizontal, Coffee } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { ActivityHeatmap } from "@/components/heatmap/activity-heatmap";
import { saveUserSettings } from "@/lib/services/settings.service";
import type { ScoringConfig } from "@/lib/types";
import { weekdayShortLabel } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export default function ActivityPage() {
  const { user } = useAuth();
  const {
    settings,
    activities,
    habitLogs,
    dailyEntries,
    goals,
    habits,
    todayKey,
    activeYear,
    setActiveYear,
    setSettingsLocal,
  } = useData();

  const [scoringDraft, setScoringDraft] = React.useState<ScoringConfig | null>(null);
  const scoring = scoringDraft ?? settings.scoring;
  const setScoring = (updater: (prev: ScoringConfig) => ScoringConfig) =>
    setScoringDraft((prev) => updater(prev ?? settings.scoring));

  const [restWeekdaysDraft, setRestWeekdaysDraft] = React.useState<number[] | null>(null);
  const restWeekdays = restWeekdaysDraft ?? settings.restWeekdays;

  const [saving, setSaving] = React.useState(false);

  const toggleRestWeekday = (dow: number) => {
    const base = restWeekdaysDraft ?? settings.restWeekdays;
    setRestWeekdaysDraft(
      base.includes(dow) ? base.filter((d) => d !== dow) : [...base, dow].sort()
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const updated = await saveUserSettings(user.uid, {
        scoring,
        restWeekdays,
      });
      setSettingsLocal(updated);
      toast.success("Heatmap scoring & rest days saved");
    } catch {
      toast.error("Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div>
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
          <Flame className="h-6 w-6 text-[#8B5CF6]" />
          <span className="text-gradient">Consistency</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          View your whole year at a glance and mark rest days so breaks never hurt your streak.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Year at a Glance</CardTitle>
          <CardDescription>Every colored square reflects the tasks, habits, and rest days you recorded.</CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap
            year={activeYear}
            onYearChange={setActiveYear}
            activities={activities}
            habitLogs={habitLogs}
            dailyEntries={dailyEntries}
            goals={goals}
            habits={habits}
            scoring={settings.scoring}
            restDays={settings.restDays}
            restWeekdays={settings.restWeekdays}
            todayKey={todayKey}
            showControls
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
              Daily Activity Levels
            </CardTitle>
            <CardDescription>Choose how much effort lights up each square on your calendar.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>How to count</Label>
                  <Select
                    value={scoring.mode}
                    onValueChange={(v) =>
                      setScoring((prev) => ({ ...prev, mode: v as ScoringConfig["mode"] }))
                    }
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">Percent Completed</SelectItem>
                      <SelectItem value="weighted_points">Task Importance</SelectItem>
                      <SelectItem value="activity_count">Number of Tasks</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="st">Daily Target</Label>
                  <Input
                    id="st"
                    type="number"
                    min="1"
                    value={scoring.dailyActivityTarget}
                    onChange={(e) =>
                      setScoring((prev) => ({
                        ...prev,
                        dailyActivityTarget: Number(e.target.value) || 1,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ["level1Threshold", "Level 1 (Low)"],
                    ["level2Threshold", "Level 2 (Moderate)"],
                    ["level3Threshold", "Level 3 (High)"],
                    ["level4Threshold", "Level 4 (Excellent)"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="space-y-1.5">
                    <Label htmlFor={key}>{label}</Label>
                    <Input
                      id={key}
                      type="number"
                      value={scoring[key]}
                      onChange={(e) =>
                        setScoring((prev) => ({ ...prev, [key]: Number(e.target.value) || 0 }))
                      }
                    />
                  </div>
                ))}
              </div>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save Scoring"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coffee className="h-4 w-4 text-[var(--accent)]" />
              Recurring Rest Days
            </CardTitle>
            <CardDescription>
              Scheduled rest weekdays never break your active streak. You can also mark single dates in Daily Tracker.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3, 4, 5, 6].map((dow) => {
                const active = restWeekdays.includes(dow);
                return (
                  <button
                    key={dow}
                    type="button"
                    onClick={() => toggleRestWeekday(dow)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {weekdayShortLabel(dow)}
                  </button>
                );
              })}
            </div>
            <Button size="sm" variant="secondary" onClick={(e) => void handleSave(e)} disabled={saving}>
              Save Rest Days
            </Button>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
