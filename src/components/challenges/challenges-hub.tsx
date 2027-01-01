"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Flame,
  Plus,
  Search,
  Sparkles,
  Trophy,
  ArrowRight,
  Calendar,
  ListChecks,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  BUILT_IN_CHALLENGE_TEMPLATES,
  CHALLENGE_CATEGORY_META,
  CHALLENGE_DIFFICULTY_META,
} from "@/lib/challenges/templates";
import { ChallengeIcon } from "./challenge-icon";
import {
  computeChallengeStats,
  deleteCustomChallengeTemplate,
  deleteUserChallenge,
  restartChallengeAttempt,
  saveChallengeRequirementUpdate,
  saveCustomChallengeTemplate,
  saveUserChallenge,
  startChallengeFromTemplate,
  toggleChallengeRestDay,
} from "@/lib/services/challenges.service";
import type {
  ChallengeCategory,
  ChallengeDifficulty,
  ChallengeTemplate,
  RequirementCompletion,
  UserChallenge,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChallengeCard } from "./challenge-card";
import { ChallengeDetailModal } from "./challenge-detail-modal";
import { ActiveChallengeDashboard } from "./active-challenge-dashboard";
import { CustomChallengeBuilder } from "./custom-challenge-builder";
import { toast } from "sonner";

type DurationFilter = "all" | "short" | "medium" | "long";

export function ChallengesHub() {
  const { user } = useAuth();
  const {
    settings,
    habits,
    habitLogs,
    challengeTemplates,
    challenges,
    challengeLogs,
    todayKey,
    refreshChallenges,
    upsertChallengeLocal,
    removeChallengeLocal,
    upsertChallengeLogLocal,
    upsertHabitLogLocal,
  } = useData();

  const [selectedChallengeId, setSelectedChallengeId] = React.useState<string | null>(
    null
  );
  const [inspectTemplate, setInspectTemplate] =
    React.useState<ChallengeTemplate | null>(null);
  const [builderOpen, setBuilderOpen] = React.useState(false);
  const [editingTemplate, setEditingTemplate] =
    React.useState<ChallengeTemplate | null>(null);

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = React.useState<string>("all");
  const [durationFilter, setDurationFilter] = React.useState<DurationFilter>("all");

  const allTemplates = React.useMemo(
    () => [...challengeTemplates, ...BUILT_IN_CHALLENGE_TEMPLATES],
    [challengeTemplates]
  );

  const activeChallenges = React.useMemo(
    () => challenges.filter((c) => c.status === "active" || c.status === "paused"),
    [challenges]
  );

  const featuredTemplate = React.useMemo(
    () => BUILT_IN_CHALLENGE_TEMPLATES.find((t) => t.featured) ?? BUILT_IN_CHALLENGE_TEMPLATES[0],
    []
  );

  const activeTemplateCounts = React.useMemo(() => {
    const activeMap = new Map<string, number>();
    const doneMap = new Map<string, number>();
    for (const c of challenges) {
      if (c.status === "active" || c.status === "paused") {
        activeMap.set(c.templateId, (activeMap.get(c.templateId) ?? 0) + 1);
      } else if (c.status === "completed") {
        doneMap.set(c.templateId, (doneMap.get(c.templateId) ?? 0) + 1);
      }
    }
    return { activeMap, doneMap };
  }, [challenges]);

  const hasFilters =
    Boolean(search.trim()) ||
    categoryFilter !== "all" ||
    difficultyFilter !== "all" ||
    durationFilter !== "all";

  const filteredTemplates = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTemplates.filter((t) => {
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (difficultyFilter !== "all" && t.difficulty !== difficultyFilter) return false;
      if (durationFilter === "short" && t.durationDays > 14) return false;
      if (durationFilter === "medium" && (t.durationDays < 15 || t.durationDays > 45))
        return false;
      if (durationFilter === "long" && t.durationDays <= 45) return false;
      if (q) {
        const hay = `${t.name} ${t.description} ${t.category} ${t.difficulty}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTemplates, categoryFilter, difficultyFilter, durationFilter, search]);

  const selectedChallenge = selectedChallengeId
    ? challenges.find((c) => c.id === selectedChallengeId) ?? null
    : null;

  // Handlers
  const handleStartChallenge = async (params: {
    template: ChallengeTemplate;
    startDate: string;
    habitLinks: Record<string, string>;
    remindersEnabled: boolean;
    reminderTime: string;
    notificationsEnabled: boolean;
  }) => {
    if (!user) return;
    try {
      const created = await startChallengeFromTemplate(user.uid, params);
      upsertChallengeLocal(created);
      setSelectedChallengeId(created.id);
      toast.success(`Started ${created.name} — Day 1 begins!`);
    } catch (err) {
      console.error("Failed starting challenge:", err);
      toast.error("Could not start challenge. Please try again.");
    }
  };

  const handleUpdateRequirement = async (
    challenge: UserChallenge,
    date: string,
    requirementId: string,
    update: RequirementCompletion
  ) => {
    if (!user) return;
    const existingLog = challengeLogs.find(
      (l) =>
        l.challengeId === challenge.id &&
        l.attemptNumber === challenge.attemptNumber &&
        l.date === date
    );
    try {
      const { log, syncedHabitLog } = await saveChallengeRequirementUpdate(
        user.uid,
        {
          challenge,
          date,
          requirementId,
          update,
          existingLog,
          existingHabitLogs: habitLogs,
        }
      );
      upsertChallengeLogLocal(log);
      if (syncedHabitLog) {
        upsertHabitLogLocal(syncedHabitLog);
      }

      // Check if full challenge reached completion
      const stats = computeChallengeStats(
        challenge,
        [...challengeLogs.filter((l) => l.id !== log.id), log],
        todayKey
      );
      if (
        challenge.status === "active" &&
        stats.completedDays >= challenge.durationDays
      ) {
        const finished = await saveUserChallenge(user.uid, {
          ...challenge,
          status: "completed",
        });
        upsertChallengeLocal(finished);
        toast.success(`Congratulations! You finished ${challenge.name}!`);
      }
    } catch (err) {
      console.error("Failed updating challenge requirement:", err);
      toast.error("Could not save progress. Please try again.");
    }
  };

  const handleToggleRestDay = async (
    challenge: UserChallenge,
    date: string,
    isRest: boolean
  ) => {
    if (!user) return;
    const existingLog = challengeLogs.find(
      (l) =>
        l.challengeId === challenge.id &&
        l.attemptNumber === challenge.attemptNumber &&
        l.date === date
    );
    try {
      const log = await toggleChallengeRestDay(
        user.uid,
        challenge,
        date,
        isRest,
        existingLog
      );
      upsertChallengeLogLocal(log);
      toast.success(isRest ? "Rest day recorded" : "Rest day removed");
    } catch (err) {
      console.error("Failed toggling rest day:", err);
      toast.error("Could not update rest day.");
    }
  };

  const handleRestart = async (
    challenge: UserChallenge,
    reason: "missed_day" | "manual_restart"
  ) => {
    if (!user) return;
    try {
      const stats = computeChallengeStats(challenge, challengeLogs, todayKey);
      const updated = await restartChallengeAttempt(
        user.uid,
        challenge,
        stats,
        todayKey,
        reason
      );
      upsertChallengeLocal(updated);
      toast.success(
        `Restarted ${challenge.name} — Attempt #${updated.attemptNumber} begins today`
      );
    } catch (err) {
      console.error("Failed restarting challenge:", err);
      toast.error("Could not restart challenge.");
    }
  };

  const handleTogglePause = async (challenge: UserChallenge) => {
    if (!user) return;
    try {
      const nextStatus = challenge.status === "paused" ? "active" : "paused";
      const updated = await saveUserChallenge(user.uid, {
        ...challenge,
        status: nextStatus,
      });
      upsertChallengeLocal(updated);
      toast.success(nextStatus === "paused" ? "Challenge paused" : "Challenge resumed");
    } catch (err) {
      console.error("Failed toggling challenge pause:", err);
      toast.error("Could not update challenge status.");
    }
  };

  const handleArchive = async (challenge: UserChallenge) => {
    if (!user) return;
    try {
      const updated = await saveUserChallenge(user.uid, {
        ...challenge,
        status: "archived",
      });
      upsertChallengeLocal(updated);
      setSelectedChallengeId(null);
      toast.success("Challenge archived");
    } catch (err) {
      console.error("Failed archiving challenge:", err);
      toast.error("Could not archive challenge.");
    }
  };

  const handleDeleteChallenge = async (challenge: UserChallenge) => {
    if (!user) return;
    try {
      await deleteUserChallenge(user.uid, challenge.id);
      removeChallengeLocal(challenge.id);
      setSelectedChallengeId(null);
      toast.success("Challenge deleted");
    } catch (err) {
      console.error("Failed deleting challenge:", err);
      toast.error("Could not delete challenge.");
    }
  };

  const handleSaveCustomTemplate = async (
    data: Omit<ChallengeTemplate, "id" | "isBuiltIn" | "createdAt" | "updatedAt"> & {
      id?: string;
      createdAt?: string;
    }
  ) => {
    if (!user) return;
    try {
      await saveCustomChallengeTemplate(user.uid, data);
      await refreshChallenges();
      toast.success(data.id ? "Template updated" : "Custom challenge created");
    } catch (err) {
      console.error("Failed saving custom template:", err);
      toast.error("Could not save custom challenge.");
      throw err;
    }
  };

  const handleDeleteCustomTemplate = async (tpl: ChallengeTemplate) => {
    if (!user) return;
    try {
      await deleteCustomChallengeTemplate(user.uid, tpl.id);
      await refreshChallenges();
      toast.success("Custom template deleted");
    } catch (err) {
      console.error("Failed deleting custom template:", err);
      toast.error("Could not delete template.");
    }
  };

  // Dedicated Active Challenge View
  if (selectedChallenge) {
    return (
      <ActiveChallengeDashboard
        challenge={selectedChallenge}
        logs={challengeLogs}
        habits={habits}
        todayKey={todayKey}
        dateFormat={settings.dateFormat}
        timeFormat={settings.timeFormat ?? "12h"}
        onBack={() => setSelectedChallengeId(null)}
        onUpdateRequirement={handleUpdateRequirement}
        onToggleRestDay={handleToggleRestDay}
        onRestart={handleRestart}
        onTogglePause={handleTogglePause}
        onArchive={handleArchive}
        onDelete={handleDeleteChallenge}
      />
    );
  }

  const popularTemplates = BUILT_IN_CHALLENGE_TEMPLATES.filter((t) => t.popular);
  const recommendedTemplates = BUILT_IN_CHALLENGE_TEMPLATES.filter((t) => t.recommended);
  const beginnerTemplates = BUILT_IN_CHALLENGE_TEMPLATES.filter(
    (t) => t.difficulty === "beginner"
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* Active Challenges Strip */}
      {activeChallenges.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
              Your Active Challenges ({activeChallenges.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeChallenges.map((ch) => {
              const stats = computeChallengeStats(ch, challengeLogs, todayKey);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChallengeId(ch.id)}
                  className="group text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent)]/60 p-4 space-y-3 transition-all cursor-pointer surface-sheen"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${ch.color}24`,
                          color: ch.color,
                        }}
                      >
                        <ChallengeIcon name={ch.icon} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                          {ch.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
                          Day {stats.currentDayNumber} of {ch.durationDays} ·{" "}
                          {stats.currentStreak}d streak
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {ch.status === "paused" && (
                        <Badge variant="warning" className="text-[10px]">
                          Paused
                        </Badge>
                      )}
                      {stats.policyTriggered && (
                        <Badge variant="danger" className="text-[10px]">
                          Action needed
                        </Badge>
                      )}
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {stats.overallProgressPercent}%
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={stats.overallProgressPercent}
                    variant={stats.overallProgressPercent === 100 ? "success" : "brand"}
                    className="h-1.5"
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Challenge Hero Card */}
      {!hasFilters && (
        <section
          className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] gradient-border p-5 sm:p-7"
          style={{
            background:
              "radial-gradient(120% 100% at 95% 0%, rgba(239,68,68,0.18) 0%, rgba(71,72,207,0.14) 48%, transparent 100%), var(--bg-card)",
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" className="gap-1">
                  <Sparkles className="h-3 w-3" />
                  Featured Challenge
                </Badge>
                <Badge variant={CHALLENGE_DIFFICULTY_META[featuredTemplate.difficulty].badge}>
                  {CHALLENGE_DIFFICULTY_META[featuredTemplate.difficulty].label}
                </Badge>
                {featuredTemplate.isOfficialRules && (
                  <Badge variant="outline" className="text-[10px]">
                    Official Rules
                  </Badge>
                )}
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
                  {featuredTemplate.name}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {featuredTemplate.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[var(--text-secondary)] font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {featuredTemplate.durationDays} days
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {featuredTemplate.requirements.length} daily rules
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                className="hidden sm:flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10"
                style={{
                  backgroundColor: `${featuredTemplate.color}22`,
                  color: featuredTemplate.color,
                }}
              >
                <ChallengeIcon name={featuredTemplate.icon} className="h-7 w-7" />
              </div>
              <Button
                onClick={() => setInspectTemplate(featuredTemplate)}
                className="gap-1.5"
              >
                Explore Rules
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingTemplate(null);
                  setBuilderOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Custom
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-tertiary)]" />
          <Input
            placeholder="Search challenges..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-9 pr-8 text-xs rounded-[10px] bg-[var(--bg-secondary)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-[140px] rounded-[10px] text-xs bg-[var(--bg-secondary)]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {(Object.keys(CHALLENGE_CATEGORY_META) as ChallengeCategory[]).map((c) => (
                <SelectItem key={c} value={c}>
                  {CHALLENGE_CATEGORY_META[c].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
            <SelectTrigger className="h-9 w-[138px] rounded-[10px] text-xs bg-[var(--bg-secondary)]">
              <SelectValue placeholder="Difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All levels</SelectItem>
              {(Object.keys(CHALLENGE_DIFFICULTY_META) as ChallengeDifficulty[]).map((d) => (
                <SelectItem key={d} value={d}>
                  {CHALLENGE_DIFFICULTY_META[d].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={durationFilter}
            onValueChange={(v) => setDurationFilter(v as DurationFilter)}
          >
            <SelectTrigger className="h-9 w-[138px] rounded-[10px] text-xs bg-[var(--bg-secondary)]">
              <SelectValue placeholder="Duration" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any duration</SelectItem>
              <SelectItem value="short">Short (≤ 14d)</SelectItem>
              <SelectItem value="medium">Medium (15–45d)</SelectItem>
              <SelectItem value="long">Long (45d+)</SelectItem>
            </SelectContent>
          </Select>

          <Button
            size="sm"
            variant="secondary"
            className="h-9 rounded-[10px]"
            onClick={() => {
              setEditingTemplate(null);
              setBuilderOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New Custom
          </Button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(["all", ...Object.keys(CHALLENGE_CATEGORY_META)] as const).map((cat) => {
          const active = categoryFilter === cat;
          const label =
            cat === "all"
              ? "All"
              : CHALLENGE_CATEGORY_META[cat as ChallengeCategory].label;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Filtered Results OR Curated Discovery Shelves */}
      {hasFilters ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Matching Challenges ({filteredTemplates.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
                setDifficultyFilter("all");
                setDurationFilter("all");
              }}
              className="text-xs text-[var(--accent)] hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
          {filteredTemplates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-10 text-center space-y-2">
              <Trophy className="h-7 w-7 mx-auto text-[var(--text-tertiary)]" />
              <p className="text-xs text-[var(--text-secondary)]">
                No challenges match your filters.
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingTemplate(null);
                  setBuilderOpen(true);
                }}
              >
                Create Custom Challenge
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map((tpl) => (
                <ChallengeCard
                  key={tpl.id}
                  template={tpl}
                  activeCount={activeTemplateCounts.activeMap.get(tpl.id) ?? 0}
                  completedCount={activeTemplateCounts.doneMap.get(tpl.id) ?? 0}
                  onSelect={setInspectTemplate}
                  onEditCustom={(t) => {
                    setEditingTemplate(t);
                    setBuilderOpen(true);
                  }}
                  onDeleteCustom={(t) => void handleDeleteCustomTemplate(t)}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-7">
          {challengeTemplates.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Your Custom Challenges</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {challengeTemplates.map((tpl) => (
                  <ChallengeCard
                    key={tpl.id}
                    template={tpl}
                    activeCount={activeTemplateCounts.activeMap.get(tpl.id) ?? 0}
                    completedCount={activeTemplateCounts.doneMap.get(tpl.id) ?? 0}
                    onSelect={setInspectTemplate}
                    onEditCustom={(t) => {
                      setEditingTemplate(t);
                      setBuilderOpen(true);
                    }}
                    onDeleteCustom={(t) => void handleDeleteCustomTemplate(t)}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-[var(--accent)]" />
              Popular Challenges
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {popularTemplates.map((tpl) => (
                <ChallengeCard
                  key={tpl.id}
                  template={tpl}
                  activeCount={activeTemplateCounts.activeMap.get(tpl.id) ?? 0}
                  completedCount={activeTemplateCounts.doneMap.get(tpl.id) ?? 0}
                  onSelect={setInspectTemplate}
                />
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              Recommended &amp; Beginner-Friendly
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from(
                new Map(
                  [...recommendedTemplates, ...beginnerTemplates].map((t) => [t.id, t])
                ).values()
              ).map((tpl) => (
                <ChallengeCard
                  key={tpl.id}
                  template={tpl}
                  activeCount={activeTemplateCounts.activeMap.get(tpl.id) ?? 0}
                  completedCount={activeTemplateCounts.doneMap.get(tpl.id) ?? 0}
                  onSelect={setInspectTemplate}
                />
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Full Challenge Library</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {BUILT_IN_CHALLENGE_TEMPLATES.map((tpl) => (
                <ChallengeCard
                  key={tpl.id}
                  template={tpl}
                  activeCount={activeTemplateCounts.activeMap.get(tpl.id) ?? 0}
                  completedCount={activeTemplateCounts.doneMap.get(tpl.id) ?? 0}
                  onSelect={setInspectTemplate}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Detail & Start Commitment Modal */}
      <ChallengeDetailModal
        key={inspectTemplate?.id ?? "closed"}
        template={inspectTemplate}
        open={Boolean(inspectTemplate)}
        onOpenChange={(o) => !o && setInspectTemplate(null)}
        habits={habits}
        todayKey={todayKey}
        dateFormat={settings.dateFormat}
        timeFormat={settings.timeFormat ?? "12h"}
        weekStartDay={settings.weekStartDay}
        timezone={settings.timezone}
        onStart={handleStartChallenge}
      />

      {/* Custom Challenge Builder */}
      <CustomChallengeBuilder
        key={editingTemplate?.id ?? (builderOpen ? "new-open" : "new-closed")}
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        editing={editingTemplate}
        onSave={handleSaveCustomTemplate}
      />
    </motion.div>
  );
}
