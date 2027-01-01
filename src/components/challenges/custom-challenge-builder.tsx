"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  ChallengeCategory,
  ChallengeDifficulty,
  ChallengeRequirement,
  ChallengeRequirementType,
  ChallengeTemplate,
  MissedDayPolicy,
} from "@/lib/types";
import {
  CHALLENGE_CATEGORY_META,
  CHALLENGE_DIFFICULTY_META,
  CHALLENGE_ICON_MAP,
  MISSED_DAY_POLICY_META,
  REQUIREMENT_TYPE_META,
} from "@/lib/challenges/templates";
import { ChallengeIcon } from "./challenge-icon";
import { PALETTE_SWATCHES } from "@/lib/constants";
import { generateId } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import { toast } from "sonner";

interface CustomChallengeBuilderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: ChallengeTemplate | null;
  onSave: (
    data: Omit<ChallengeTemplate, "id" | "isBuiltIn" | "createdAt" | "updatedAt"> & {
      id?: string;
      createdAt?: string;
    }
  ) => Promise<void>;
}

const ICON_OPTIONS = Object.keys(CHALLENGE_ICON_MAP).slice(0, 12);

export function CustomChallengeBuilder({
  open,
  onOpenChange,
  editing,
  onSave,
}: CustomChallengeBuilderProps) {
  const [name, setName] = React.useState(editing?.name ?? "");
  const [description, setDescription] = React.useState(editing?.description ?? "");
  const [icon, setIcon] = React.useState(editing?.icon ?? "trophy");
  const [color, setColor] = React.useState(editing?.color ?? PALETTE_SWATCHES[0]);
  const [durationDays, setDurationDays] = React.useState(String(editing?.durationDays ?? 30));
  const [category, setCategory] = React.useState<ChallengeCategory>(editing?.category ?? "custom");
  const [difficulty, setDifficulty] = React.useState<ChallengeDifficulty>(
    editing?.difficulty ?? "intermediate"
  );
  const [missedDayPolicy, setMissedDayPolicy] = React.useState<MissedDayPolicy>(
    editing?.missedDayPolicy ?? "continue"
  );
  const [maxMissedDays, setMaxMissedDays] = React.useState(
    String(editing?.maxMissedDays ?? 3)
  );
  const [customPolicyNote, setCustomPolicyNote] = React.useState(
    editing?.customPolicyNote ?? ""
  );
  const [allowRestDays, setAllowRestDays] = React.useState(
    editing?.allowRestDays ?? false
  );
  const [restDaysPerWeek, setRestDaysPerWeek] = React.useState(
    String(editing?.restDaysPerWeek ?? 1)
  );
  const [rulesText, setRulesText] = React.useState(
    editing?.rules?.join("\n") ?? ""
  );
  const [requirements, setRequirements] = React.useState<ChallengeRequirement[]>(
    editing?.requirements ?? [
      {
        id: generateId("req"),
        title: "Daily focus session",
        type: "duration",
        target: 30,
        unit: "min",
        required: true,
      },
    ]
  );
  const [saving, setSaving] = React.useState(false);

  const addRequirement = () => {
    setRequirements((prev) => [
      ...prev,
      {
        id: generateId("req"),
        title: "",
        type: "checkbox",
        required: true,
      },
    ]);
  };

  const updateReq = (idx: number, patch: Partial<ChallengeRequirement>) => {
    setRequirements((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
  };

  const removeReq = (idx: number) => {
    setRequirements((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const validReqs = requirements.filter((r) => r.title.trim());
    if (validReqs.length === 0) {
      toast.error("Add at least one daily requirement.");
      return;
    }

    const dur = Math.max(1, Math.min(366, Math.trunc(Number(durationDays) || 30)));
    const rules = rulesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      await onSave({
        id: editing?.id,
        createdAt: editing?.createdAt,
        name: name.trim(),
        description: description.trim() || `Custom ${dur}-day personal challenge.`,
        icon,
        color,
        durationDays: dur,
        category,
        difficulty,
        isOfficialRules: false,
        adaptationLabel: "Custom challenge",
        objectives: editing?.objectives ?? [],
        rules: rules.length > 0 ? rules : validReqs.map((r) => r.title.trim()),
        preparation: editing?.preparation ?? [],
        completionCriteria: `Complete your daily requirements across ${dur} days.`,
        missedDayPolicy,
        maxMissedDays:
          missedDayPolicy === "limited_misses"
            ? Math.max(1, Math.trunc(Number(maxMissedDays) || 3))
            : undefined,
        customPolicyNote:
          missedDayPolicy === "custom" ? customPolicyNote.trim() : undefined,
        allowRestDays,
        restDaysPerWeek: allowRestDays
          ? Math.max(1, Math.min(6, Math.trunc(Number(restDaysPerWeek) || 1)))
          : undefined,
        requirements: validReqs.map((r) => ({
          ...r,
          title: r.title.trim(),
          target:
            r.type === "numeric" || r.type === "quantity" || r.type === "duration"
              ? Math.max(1, Number(r.target) || 1)
              : undefined,
          unit: r.unit?.trim() || undefined,
        })),
        milestones: [
          ...(dur >= 14 ? [{ day: 7, title: "Week 1 Complete" }] : []),
          ...(dur >= 20 ? [{ day: Math.round(dur / 2), title: "Halfway Point" }] : []),
          { day: dur, title: "Challenge Finisher" },
        ],
        visibility: "private",
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Custom Challenge Template" : "Create Custom Challenge"}
          </DialogTitle>
          <DialogDescription>
            Design your own rules, tracking types, and missed-day policy. Editing a template never alters active or past attempts.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cb-name">Challenge Name</Label>
            <Input
              id="cb-name"
              placeholder="e.g. 30-Day Deep Work Sprint"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cb-desc">Description</Label>
            <Textarea
              id="cb-desc"
              rows={2}
              placeholder="What makes this challenge meaningful?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cb-dur">Duration (days)</Label>
              <Input
                id="cb-dur"
                type="number"
                min="1"
                max="366"
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as ChallengeCategory)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(CHALLENGE_CATEGORY_META) as ChallengeCategory[]).map(
                    (c) => (
                      <SelectItem key={c} value={c}>
                        {CHALLENGE_CATEGORY_META[c].label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Difficulty</Label>
              <Select
                value={difficulty}
                onValueChange={(v) => setDifficulty(v as ChallengeDifficulty)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(CHALLENGE_DIFFICULTY_META) as ChallengeDifficulty[]).map(
                    (d) => (
                      <SelectItem key={d} value={d}>
                        {CHALLENGE_DIFFICULTY_META[d].label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Icon & Accent Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-1.5">
                {ICON_OPTIONS.map((key) => {
                  const active = icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setIcon(key)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <ChallengeIcon name={key} className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Accent Color</Label>
              <div className="flex flex-wrap gap-2 pt-1">
                {PALETTE_SWATCHES.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => setColor(sw)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      color === sw
                        ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--bg-card)]"
                        : ""
                    }`}
                    style={{ backgroundColor: sw }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Daily Requirements Builder */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Daily Requirements</Label>
              <Button type="button" variant="secondary" size="sm" onClick={addRequirement}>
                <Plus className="h-3 w-3" />
                Add Requirement
              </Button>
            </div>

            <div className="space-y-2.5">
              {requirements.map((req, idx) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      placeholder={`Requirement #${idx + 1} (e.g. Read 20 pages)`}
                      value={req.title}
                      onChange={(e) => updateReq(idx, { title: e.target.value })}
                      className="h-9 text-xs"
                    />
                    {requirements.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-red-400/70 hover:text-red-400 shrink-0"
                        onClick={() => removeReq(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Select
                      value={req.type}
                      onValueChange={(v) => {
                        const nextType = v as ChallengeRequirementType;
                        const meta = REQUIREMENT_TYPE_META[nextType];
                        updateReq(idx, {
                          type: nextType,
                          target: meta.defaultTarget,
                          unit: meta.defaultUnit,
                        });
                      }}
                    >
                      <SelectTrigger className="h-8 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.keys(REQUIREMENT_TYPE_META) as ChallengeRequirementType[]
                        ).map((t) => (
                          <SelectItem key={t} value={t}>
                            {REQUIREMENT_TYPE_META[t].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {(req.type === "numeric" ||
                      req.type === "quantity" ||
                      req.type === "duration") && (
                      <>
                        <Input
                          type="number"
                          min="1"
                          placeholder="Target"
                          value={req.target ?? ""}
                          onChange={(e) =>
                            updateReq(idx, { target: Number(e.target.value) || 1 })
                          }
                          className="h-8 text-[11px] font-mono"
                        />
                        <Input
                          placeholder="Unit (e.g. min, pages)"
                          value={req.unit ?? ""}
                          onChange={(e) => updateReq(idx, { unit: e.target.value })}
                          className="h-8 text-[11px]"
                        />
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Missed-Day Policy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Missed-Day Policy</Label>
              <Select
                value={missedDayPolicy}
                onValueChange={(v) => setMissedDayPolicy(v as MissedDayPolicy)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(MISSED_DAY_POLICY_META) as MissedDayPolicy[]).map(
                    (p) => (
                      <SelectItem key={p} value={p}>
                        {MISSED_DAY_POLICY_META[p].label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            {missedDayPolicy === "limited_misses" && (
              <div className="space-y-1.5">
                <Label htmlFor="cb-grace">Max Missed Days</Label>
                <Input
                  id="cb-grace"
                  type="number"
                  min="1"
                  max="30"
                  value={maxMissedDays}
                  onChange={(e) => setMaxMissedDays(e.target.value)}
                />
              </div>
            )}
          </div>

          {missedDayPolicy === "custom" && (
            <div className="space-y-1.5">
              <Label htmlFor="cb-cpol">Custom Missed-Day Rule</Label>
              <Input
                id="cb-cpol"
                placeholder="Describe what happens if a day is missed..."
                value={customPolicyNote}
                onChange={(e) => setCustomPolicyNote(e.target.value)}
              />
            </div>
          )}

          {/* Rest Days */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
            <div>
              <p className="text-xs font-medium">Allow Rest Days</p>
              <p className="text-[10px] text-[var(--text-tertiary)]">
                Let rest days protect your streak.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {allowRestDays && (
                <Input
                  type="number"
                  min="1"
                  max="6"
                  value={restDaysPerWeek}
                  onChange={(e) => setRestDaysPerWeek(e.target.value)}
                  className="h-7 w-14 text-xs font-mono"
                  title="Rest days per week"
                />
              )}
              <Switch checked={allowRestDays} onCheckedChange={setAllowRestDays} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cb-rules">Rules (one per line, optional)</Label>
            <Textarea
              id="cb-rules"
              rows={3}
              placeholder="Write clear rules for yourself..."
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Template" : "Create Challenge"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
