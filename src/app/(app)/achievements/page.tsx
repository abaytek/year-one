"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Flame,
  Globe,
  Lock,
  Share2,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { useAchievements } from "@/components/achievements/achievement-provider";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_DEFINITIONS,
  RARITY_META,
  type AchievementCategory,
} from "@/lib/achievements/definitions";
import {
  evaluateAchievementProgress,
  evaluateChallengeCertificateEligibility,
} from "@/lib/achievements/engine";
import { AchievementBadge } from "@/components/achievements/achievement-badge";
import { UnifiedContributionGraph } from "@/components/achievements/unified-contribution-graph";
import { AchievementProfileSettings } from "@/components/achievements/achievement-profile-settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { cn, formatDisplayDate } from "@/lib/utils";
import { toast } from "sonner";

const PAGE_SIZE = 12;

export default function AchievementsPage() {
  const {
    activities,
    habitLogs,
    challengeLogs,
    dailyEntries,
    challenges,
    todayKey,
  } = useData();
  const {
    metrics,
    unlocked,
    certificates,
    publicProfile,
    toggleAchievementPublic,
    toggleCertificatePublic,
    openShareForAchievement,
    openShareForCertificate,
  } = useAchievements();

  const [category, setCategory] = React.useState<"all" | AchievementCategory>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "unlocked" | "locked">("all");
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);

  const unlockedMap = React.useMemo(
    () => new Map(unlocked.map((u) => [u.achievementId, u])),
    [unlocked]
  );

  const filteredDefs = React.useMemo(() => {
    return ACHIEVEMENT_DEFINITIONS.filter((def) => {
      if (category !== "all" && def.category !== category) return false;
      const isUnlocked = unlockedMap.has(def.id);
      if (statusFilter === "unlocked" && !isUnlocked) return false;
      if (statusFilter === "locked" && isUnlocked) return false;
      return true;
    }).sort((a, b) => {
      const au = unlockedMap.has(a.id) ? 0 : 1;
      const bu = unlockedMap.has(b.id) ? 0 : 1;
      if (au !== bu) return au - bu;
      return a.sortOrder - b.sortOrder;
    });
  }, [category, statusFilter, unlockedMap]);

  const challengeProgressRows = React.useMemo(() => {
    const certMap = new Map(certificates.map((c) => [`${c.challengeId}_a${c.attemptNumber}`, c]));
    return challenges.map((ch) => ({
      challenge: ch,
      eligibility: evaluateChallengeCertificateEligibility(ch, challengeLogs, todayKey),
      certificate: certMap.get(`${ch.id}_a${ch.attemptNumber}`),
    }));
  }, [challenges, challengeLogs, certificates, todayKey]);

  const completionPct = Math.round(
    (unlocked.length / Math.max(ACHIEVEMENT_DEFINITIONS.length, 1)) * 100
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <Trophy className="h-6 w-6 text-amber-400" />
            <span className="text-gradient">Achievements &amp; Sharing</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Unlock verified badges, export high-resolution cards &amp; certificates, and manage your public consistency profile.
          </p>
        </div>

        {publicProfile.enabled && publicProfile.username && (
          <Button asChild size="sm" variant="secondary">
            <Link href={`/u/${publicProfile.username}`} target="_blank">
              <Globe className="h-3.5 w-3.5 text-[var(--success)]" />
              @{publicProfile.username}
              <ExternalLink className="h-3 w-3" />
            </Link>
          </Button>
        )}
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="gradient-border">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Unlocked Badges
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-semibold tabular-nums">
                {unlocked.length}
              </span>
              <span className="text-xs font-mono text-[var(--text-tertiary)]">
                / {ACHIEVEMENT_DEFINITIONS.length} ({completionPct}%)
              </span>
            </div>
            <Progress value={completionPct} className="mt-2.5 h-1.5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Verified Certificates
            </p>
            <p className="text-2xl font-mono font-semibold tabular-nums mt-1 flex items-center gap-2">
              {certificates.length}
              <Award className="h-4 w-4 text-amber-400" />
            </p>
            <p className="text-[11px] text-[var(--text-tertiary)] mt-1">
              {metrics.challengesCompleted} challenges verified
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Best Active Streak
            </p>
            <p className="text-2xl font-mono font-semibold tabular-nums mt-1 flex items-center gap-2">
              {metrics.longestActiveStreak}d
              <Flame className="h-4 w-4 text-amber-400" />
            </p>
            <p className="text-[11px] text-[var(--text-tertiary)] mt-1">
              Current: {metrics.currentActiveStreak}d
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Learning Logged
            </p>
            <p className="text-2xl font-mono font-semibold tabular-nums mt-1">
              {metrics.learningHours}h
            </p>
            <p className="text-[11px] text-[var(--text-tertiary)] mt-1">
              {metrics.tasksCompleted} tasks completed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="badges" className="space-y-5">
        <TabsList className="flex flex-wrap h-auto gap-1 w-fit">
          <TabsTrigger value="badges">Badges ({unlocked.length})</TabsTrigger>
          <TabsTrigger value="certificates">Certificates ({certificates.length})</TabsTrigger>
          <TabsTrigger value="consistency">Consistency Graph</TabsTrigger>
          <TabsTrigger value="profile">Public Profile &amp; Privacy</TabsTrigger>
        </TabsList>

        {/* TAB 1: BADGES */}
        <TabsContent value="badges" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {ACHIEVEMENT_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer",
                    category === c.id
                      ? "border-[#8B5CF6]/55 bg-[#8B5CF6]/15 text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1">
              {(["all", "unlocked", "locked"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] capitalize cursor-pointer",
                    statusFilter === s
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium"
                      : "text-[var(--text-secondary)]"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredDefs.slice(0, visibleCount).map((def) => {
              const rec = unlockedMap.get(def.id);
              const prog = evaluateAchievementProgress(def, metrics);
              const rarity = RARITY_META[def.rarity];

              return (
                <Card
                  key={def.id}
                  className={cn(
                    "transition-colors",
                    rec ? "gradient-border" : "opacity-85"
                  )}
                >
                  <CardContent className="p-4 space-y-3.5">
                    <div className="flex items-start gap-3.5">
                      <AchievementBadge
                        icon={def.icon}
                        theme={def.theme}
                        rarity={def.rarity}
                        unlocked={Boolean(rec)}
                        glow={Boolean(rec && (def.rarity === "epic" || def.rarity === "legendary"))}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold truncate">{def.name}</h3>
                          <Badge variant="outline" className={cn("text-[10px] shrink-0", rarity.badgeClass)}>
                            {rarity.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {def.description}
                        </p>
                      </div>
                    </div>

                    {rec ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                        <span className="text-[11px] font-mono text-[var(--text-tertiary)] flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                          {formatDisplayDate(rec.unlockedAt.slice(0, 10))}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-[11px]"
                            onClick={async () => {
                              try {
                                await toggleAchievementPublic(rec.id, !rec.isPublic);
                                toast.success(rec.isPublic ? "Set to private" : "Enabled public link");
                              } catch {
                                toast.error("Failed updating privacy.");
                              }
                            }}
                          >
                            {rec.isPublic ? (
                              <>
                                <Globe className="h-3 w-3 text-[var(--success)]" />
                                Public
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" />
                                Private
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => openShareForAchievement(rec)}
                          >
                            <Share2 className="h-3 w-3" />
                            Share
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-tertiary)]">
                          <span>{def.conditionSummary}</span>
                          <span>
                            {Math.min(prog.current, prog.target)} / {prog.target}
                          </span>
                        </div>
                        <Progress value={prog.percent} className="h-1.5" />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {filteredDefs.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              >
                Load More ({filteredDefs.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: CERTIFICATES */}
        <TabsContent value="certificates" className="space-y-5">
          {certificates.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {certificates.map((cert) => (
                <Card key={cert.id} className="gradient-border">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AchievementBadge icon={cert.challengeIcon} theme="gold" rarity="legendary" glow />
                        <div className="min-w-0">
                          <CardTitle className="text-base truncate">
                            {cert.challengeName}
                          </CardTitle>
                          <CardDescription className="font-mono text-[11px]">
                            ID: {cert.certificateCode}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge variant="outline" className="bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/35 shrink-0">
                        <ShieldCheck className="h-3 w-3 mr-1" />
                        Verified
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                      <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-2.5">
                        <p className="text-[10px] text-[var(--text-tertiary)] uppercase">Duration</p>
                        <p className="font-semibold mt-0.5">{cert.durationDays}d</p>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-2.5">
                        <p className="text-[10px] text-[var(--text-tertiary)] uppercase">Verified</p>
                        <p className="font-semibold mt-0.5">
                          {cert.completedDays}/{cert.durationDays}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-2.5">
                        <p className="text-[10px] text-[var(--text-tertiary)] uppercase">Finished</p>
                        <p className="font-semibold mt-0.5">{cert.completionDate}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await toggleCertificatePublic(cert.id, !cert.isPublic);
                          toast.success(cert.isPublic ? "Certificate set to private" : "Certificate link enabled");
                        }}
                      >
                        {cert.isPublic ? (
                          <>
                            <Globe className="h-3.5 w-3.5 text-[var(--success)]" />
                            Public
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            Private
                          </>
                        )}
                      </Button>
                      <Button type="button" size="sm" onClick={() => openShareForCertificate(cert)}>
                        <Share2 className="h-3.5 w-3.5" />
                        Certificate &amp; Export
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Strict Certificate Eligibility</CardTitle>
              <CardDescription>
                Certificates are issued automatically only when actual daily logs satisfy every challenge rule — never from manually toggling status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {challengeProgressRows.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs text-[var(--text-secondary)]">
                    No challenges started yet. Join one from the Habit Tracker to earn verified certificates.
                  </p>
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/habits">Explore Challenges</Link>
                  </Button>
                </div>
              ) : (
                challengeProgressRows.map(({ challenge, eligibility, certificate }) => (
                  <div
                    key={challenge.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">{challenge.name}</span>
                        {certificate && (
                          <Badge variant="outline" className="bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/30 text-[10px]">
                            Issued
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {eligibility.reason}
                      </p>
                    </div>
                    <div className="w-full sm:w-44 space-y-1 shrink-0">
                      <div className="flex justify-between text-[10px] font-mono text-[var(--text-tertiary)]">
                        <span>Verified days</span>
                        <span>
                          {eligibility.completedDays}/{challenge.durationDays}
                        </span>
                      </div>
                      <Progress
                        value={Math.min(
                          100,
                          Math.round((eligibility.completedDays / Math.max(challenge.durationDays, 1)) * 100)
                        )}
                        className="h-1.5"
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CONSISTENCY GRAPH */}
        <TabsContent value="consistency">
          <UnifiedContributionGraph
            activities={activities}
            habitLogs={habitLogs}
            challengeLogs={challengeLogs}
            dailyEntries={dailyEntries}
            challenges={challenges}
            todayKey={todayKey}
          />
        </TabsContent>

        {/* TAB 4: PUBLIC PROFILE & PRIVACY */}
        <TabsContent value="profile">
          <AchievementProfileSettings />
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
