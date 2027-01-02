"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarCheck2, Check, ArrowRight, BookOpen } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { saveJournalEntry } from "@/lib/services/journal.service";
import { addDaysToKey, generateId } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics/events";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function WeeklyReviewCard() {
  const { user } = useAuth();
  const { activities, habitLogs, challenges, goals, todayKey, refreshJournal } = useData();
  const [wentWell, setWentWell] = React.useState("");
  const [toImprove, setToImprove] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  const summary = React.useMemo(() => {
    const startKey = addDaysToKey(todayKey, -6);
    const activeDates = new Set<string>();

    let tasksDone = 0;
    for (const a of activities) {
      if (a.date >= startKey && a.date <= todayKey && a.status === "completed") {
        tasksDone += 1;
        activeDates.add(a.date);
      }
    }

    let habitsDone = 0;
    for (const l of habitLogs) {
      if (l.date >= startKey && l.date <= todayKey && l.completed) {
        habitsDone += 1;
        activeDates.add(l.date);
      }
    }

    const activeGoalsCount = goals.filter((g) => g.status === "active").length;
    const activeChallengesCount = challenges.filter((c) => c.status === "active").length;

    const focusSuggestion =
      activeDates.size >= 5
        ? "Strong week — keep your current routine light and repeatable."
        : activeDates.size >= 3
          ? "Solid progress. Picking one anchor habit for mornings can make next week feel easier."
          : "Every restart counts. Aim for just 1–2 small check-ins next week.";

    return {
      activeDays: activeDates.size,
      tasksDone,
      habitsDone,
      activeGoalsCount,
      activeChallengesCount,
      focusSuggestion,
    };
  }, [activities, habitLogs, challenges, goals, todayKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!wentWell.trim() && !toImprove.trim()) {
      toast.error("Write a quick note for at least one question.");
      return;
    }
    setSaving(true);
    try {
      await saveJournalEntry(user.uid, {
        id: generateId("jrn"),
        date: todayKey,
        title: `Weekly Review · ${todayKey}`,
        goalId: "",
        achievements: wentWell.trim(),
        lessonsLearned: toImprove.trim(),
        freeWriting: `Active days: ${summary.activeDays}/7 · Tasks done: ${summary.tasksDone} · Habit check-ins: ${summary.habitsDone}.`,
        tomorrowPriorities: summary.focusSuggestion,
        tags: ["weekly-review"],
      });
      await refreshJournal();
      setSaved(true);
      setWentWell("");
      setToImprove("");
      trackEvent("weekly_review_saved", { activeDays: summary.activeDays });
      toast.success("Weekly review saved to your Journal");
    } catch {
      toast.error("Could not save your weekly review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="gradient-border">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck2 className="h-4 w-4 text-[var(--accent)]" />
              Weekly Review
            </CardTitle>
            <CardDescription className="mt-0.5">
              Optional 1-minute reflection saved directly in your Journal.
            </CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/journal">
              <BookOpen className="h-3.5 w-3.5" />
              Past Reviews
            </Link>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Transparent real-data snapshot */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "Active days", value: `${summary.activeDays}/7` },
            { label: "Tasks done", value: String(summary.tasksDone) },
            { label: "Habit check-ins", value: String(summary.habitsDone) },
            { label: "Active challenges", value: String(summary.activeChallengesCount) },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2.5"
            >
              <p className="text-[11px] text-[var(--text-tertiary)]">{item.label}</p>
              <p className="text-lg font-mono font-semibold tabular-nums mt-0.5">{item.value}</p>
            </div>
          ))}
        </div>

        <p className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/50 px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
          <span className="font-semibold">Suggested focus:</span> {summary.focusSuggestion}
        </p>

        {saved ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--success)]/35 bg-[var(--success-soft)] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--success)]">
              <Check className="h-4 w-4" />
              Saved to your Journal — nicely reflected.
            </span>
            <Button size="sm" variant="secondary" onClick={() => setSaved(false)}>
              Add another note
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="wr-well">What went well this week?</Label>
                <Textarea
                  id="wr-well"
                  rows={2}
                  placeholder="Even a small win counts..."
                  value={wentWell}
                  onChange={(e) => setWentWell(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wr-improve">What would you like to improve next week?</Label>
                <Textarea
                  id="wr-improve"
                  rows={2}
                  placeholder="One simple adjustment to try..."
                  value={toImprove}
                  onChange={(e) => setToImprove(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save to Journal"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
