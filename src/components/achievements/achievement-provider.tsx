"use client";

import * as React from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  ACHIEVEMENT_DEFINITION_MAP,
  DEFAULT_ACHIEVEMENT_PREFERENCES,
  DEFAULT_PUBLIC_PROFILE,
  type AchievementDefinition,
  type AchievementMetrics,
  type AchievementPreferences,
  type ChallengeCertificate,
  type PublicProfileSettings,
  type UserAchievement,
} from "@/lib/achievements/definitions";
import {
  computeAchievementMetrics,
  getNewlyUnlockableDefinitions,
  type CertificateEligibility,
} from "@/lib/achievements/engine";
import {
  getAchievementPreferences,
  getPublicProfileSettings,
  issueVerifiedChallengeCertificate,
  listChallengeCertificates,
  listUserAchievements,
  recordAchievementShare,
  setAchievementVisibility,
  setCertificateVisibility,
  unlockAchievements,
} from "@/lib/services/achievements.service";
import type { UserChallenge } from "@/lib/types";
import { CelebrationModal } from "./celebration-modal";
import { ShareCardDialog } from "./share-card-dialog";
import type { ShareCardData } from "./achievement-card-renderer";
import { formatDisplayDate } from "@/lib/utils";
import { toast } from "sonner";

interface AchievementContextValue {
  loaded: boolean;
  metrics: AchievementMetrics;
  unlocked: UserAchievement[];
  certificates: ChallengeCertificate[];
  verifiedChallenges: Array<{
    challenge: UserChallenge;
    eligibility: CertificateEligibility;
  }>;
  publicProfile: PublicProfileSettings;
  preferences: AchievementPreferences;
  setPublicProfileLocal: (next: PublicProfileSettings) => void;
  setPreferencesLocal: (next: AchievementPreferences) => void;
  toggleAchievementPublic: (id: string, isPublic: boolean) => Promise<void>;
  toggleCertificatePublic: (id: string, isPublic: boolean) => Promise<void>;
  openShareForAchievement: (record: UserAchievement) => void;
  openShareForCertificate: (cert: ChallengeCertificate) => void;
  refreshAchievements: () => Promise<void>;
}

const AchievementContext = React.createContext<AchievementContextValue | null>(null);

export function AchievementProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const {
    categories,
    goals,
    activities,
    habits,
    habitLogs,
    challenges,
    challengeLogs,
    todayKey,
    loadingData,
  } = useData();

  const [loaded, setLoaded] = React.useState(false);
  const [tableReady, setTableReady] = React.useState(true);
  const [unlocked, setUnlocked] = React.useState<UserAchievement[]>([]);
  const [certificates, setCertificates] = React.useState<ChallengeCertificate[]>([]);
  const [publicProfile, setPublicProfile] =
    React.useState<PublicProfileSettings>(DEFAULT_PUBLIC_PROFILE);
  const [preferences, setPreferences] = React.useState<AchievementPreferences>(
    DEFAULT_ACHIEVEMENT_PREFERENCES
  );
  const [celebrationQueue, setCelebrationQueue] = React.useState<
    Array<{ def: AchievementDefinition; record: UserAchievement }>
  >([]);
  const [shareDialogOpen, setShareDialogOpen] = React.useState(false);
  const [shareTarget, setShareTarget] = React.useState<{
    data: ShareCardData;
    targetType: "achievement" | "certificate";
    id: string;
    isPublic: boolean;
  } | null>(null);

  const evaluatingRef = React.useRef(false);
  const lastEvalKeyRef = React.useRef("");

  const { metrics, verifiedCompletedChallenges } = React.useMemo(
    () =>
      computeAchievementMetrics({
        categories,
        goals,
        activities,
        habits,
        habitLogs,
        challenges,
        challengeLogs,
        todayKey,
      }),
    [categories, goals, activities, habits, habitLogs, challenges, challengeLogs, todayKey]
  );

  const loadAll = React.useCallback(async () => {
    if (!user) return;
    try {
      const [uAch, certs, pub, prefs] = await Promise.all([
        listUserAchievements(user.uid),
        listChallengeCertificates(user.uid),
        getPublicProfileSettings(user.uid),
        getAchievementPreferences(user.uid),
      ]);
      setUnlocked(uAch);
      setCertificates(certs);
      setPublicProfile(pub);
      setPreferences(prefs);
      setTableReady(true);
    } catch (err) {
      console.warn("Achievements migration not yet applied or load skipped:", err);
      setTableReady(false);
    } finally {
      setLoaded(true);
    }
  }, [user]);

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [uAch, certs, pub, prefs] = await Promise.all([
          listUserAchievements(user.uid),
          listChallengeCertificates(user.uid),
          getPublicProfileSettings(user.uid),
          getAchievementPreferences(user.uid),
        ]);
        if (cancelled) return;
        setUnlocked(uAch);
        setCertificates(certs);
        setPublicProfile(pub);
        setPreferences(prefs);
        setTableReady(true);
      } catch (err) {
        console.warn("Achievements migration not yet applied or load skipped:", err);
        if (!cancelled) setTableReady(false);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Automatic deduplicated unlock & strict verified certificate issuance
  React.useEffect(() => {
    if (!user || !loaded || !tableReady || loadingData || evaluatingRef.current) return;

    const evalKey = JSON.stringify({
      m: metrics,
      u: unlocked.length,
      c: certificates.length,
      v: verifiedCompletedChallenges.length,
    });
    if (evalKey === lastEvalKeyRef.current) return;
    lastEvalKeyRef.current = evalKey;

    const unlockedSet = new Set(unlocked.map((u) => u.achievementId));
    const newlyUnlockable = getNewlyUnlockableDefinitions(metrics, unlockedSet);

    const existingCertKeys = new Set(
      certificates.map((c) => `${c.challengeId}_a${c.attemptNumber}`)
    );
    const certsToIssue = verifiedCompletedChallenges.filter(
      ({ challenge }) => !existingCertKeys.has(`${challenge.id}_a${challenge.attemptNumber}`)
    );

    if (newlyUnlockable.length === 0 && certsToIssue.length === 0) return;

    evaluatingRef.current = true;
    (async () => {
      try {
        if (newlyUnlockable.length > 0) {
          const inserted = await unlockAchievements(
            user.uid,
            newlyUnlockable,
            preferences.defaultShareable
          );
          if (inserted.length > 0) {
            setUnlocked((prev) => {
              const map = new Map(prev.map((p) => [p.achievementId, p]));
              for (const row of inserted) map.set(row.achievementId, row);
              return Array.from(map.values()).sort((a, b) =>
                b.unlockedAt.localeCompare(a.unlockedAt)
              );
            });
            if (preferences.celebrationsEnabled) {
              const queued = inserted
                .map((rec) => {
                  const def = ACHIEVEMENT_DEFINITION_MAP.get(rec.achievementId);
                  return def ? { def, record: rec } : null;
                })
                .filter((x): x is { def: AchievementDefinition; record: UserAchievement } => Boolean(x));
              if (queued.length > 0) {
                setCelebrationQueue((prev) => [...prev, ...queued]);
              }
            } else {
              toast.success(`Unlocked ${inserted.length} new achievement${inserted.length > 1 ? "s" : ""}!`);
            }
          }
        }

        if (certsToIssue.length > 0) {
          const newCerts: ChallengeCertificate[] = [];
          for (const { challenge, eligibility } of certsToIssue) {
            const cert = await issueVerifiedChallengeCertificate(
              user.uid,
              challenge,
              eligibility,
              preferences.defaultShareable
            );
            if (cert) newCerts.push(cert);
          }
          if (newCerts.length > 0) {
            setCertificates((prev) => [...newCerts, ...prev]);
            toast.success("Verified challenge completion certificate issued!");
          }
        }
      } catch (err) {
        console.warn("Achievement auto-evaluation skipped:", err);
      } finally {
        evaluatingRef.current = false;
      }
    })();
  }, [
    user,
    loaded,
    tableReady,
    loadingData,
    metrics,
    unlocked,
    certificates,
    verifiedCompletedChallenges,
    preferences.celebrationsEnabled,
    preferences.defaultShareable,
  ]);

  const toggleAchievementPublic = React.useCallback(
    async (id: string, isPublic: boolean) => {
      if (!user) return;
      await setAchievementVisibility(user.uid, id, isPublic);
      setUnlocked((prev) =>
        prev.map((a) => (a.id === id ? { ...a, isPublic } : a))
      );
      setShareTarget((prev) =>
        prev && prev.targetType === "achievement" && prev.id === id
          ? { ...prev, isPublic }
          : prev
      );
    },
    [user]
  );

  const toggleCertificatePublic = React.useCallback(
    async (id: string, isPublic: boolean) => {
      if (!user) return;
      await setCertificateVisibility(user.uid, id, isPublic);
      setCertificates((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isPublic } : c))
      );
      setShareTarget((prev) =>
        prev && prev.targetType === "certificate" && prev.id === id
          ? { ...prev, isPublic }
          : prev
      );
    },
    [user]
  );

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const displayName =
    publicProfile.displayName || profile?.displayName || user?.displayName || "Year One Member";

  const openShareForAchievement = React.useCallback(
    (record: UserAchievement) => {
      const def = ACHIEVEMENT_DEFINITION_MAP.get(record.achievementId);
      if (!def) return;
      const url = origin ? `${origin}/verify/${record.publicId}` : "";
      setShareTarget({
        targetType: "achievement",
        id: record.id,
        isPublic: record.isPublic,
        data: {
          kind: "achievement",
          title: def.name,
          subtitle: def.description,
          userName: displayName,
          dateLabel: formatDisplayDate(record.unlockedAt.slice(0, 10)),
          badgeLabel: `${def.rarity.toUpperCase()} · ${def.category.toUpperCase()}`,
          rarity: def.rarity,
          theme: def.theme,
          stats: [
            { label: "Streak", value: `${metrics.longestActiveStreak}d` },
            { label: "Active Days", value: String(metrics.totalActiveDays) },
            { label: "Tasks Done", value: String(metrics.tasksCompleted) },
          ],
          verificationUrl: url,
        },
      });
      setShareDialogOpen(true);
    },
    [displayName, metrics.longestActiveStreak, metrics.totalActiveDays, metrics.tasksCompleted, origin]
  );

  const openShareForCertificate = React.useCallback(
    (cert: ChallengeCertificate) => {
      const url = origin ? `${origin}/verify/${cert.certificateCode}` : "";
      setShareTarget({
        targetType: "certificate",
        id: cert.id,
        isPublic: cert.isPublic,
        data: {
          kind: "certificate",
          title: `${cert.challengeName} Completed`,
          subtitle: `Verified completion of every requirement across ${cert.durationDays} days.`,
          userName: displayName,
          dateLabel: formatDisplayDate(cert.completionDate),
          startDateLabel: formatDisplayDate(cert.startDate),
          completionDateLabel: formatDisplayDate(cert.completionDate),
          badgeLabel: "Verified Certificate",
          rarity: cert.durationDays >= 75 ? "legendary" : cert.durationDays >= 30 ? "epic" : "rare",
          theme: "gold",
          stats: [
            { label: "Duration", value: `${cert.durationDays}d` },
            { label: "Completed", value: `${cert.completedDays}/${cert.durationDays}` },
            { label: "Start", value: cert.startDate },
            { label: "Finished", value: cert.completionDate },
          ],
          certificateCode: cert.certificateCode,
          verificationUrl: url,
        },
      });
      setShareDialogOpen(true);
    },
    [displayName, origin]
  );

  const currentCelebration = celebrationQueue[0] ?? null;

  return (
    <AchievementContext.Provider
      value={{
        loaded,
        metrics,
        unlocked,
        certificates,
        verifiedChallenges: verifiedCompletedChallenges,
        publicProfile,
        preferences,
        setPublicProfileLocal: setPublicProfile,
        setPreferencesLocal: setPreferences,
        toggleAchievementPublic,
        toggleCertificatePublic,
        openShareForAchievement,
        openShareForCertificate,
        refreshAchievements: loadAll,
      }}
    >
      {children}

      <CelebrationModal
        item={currentCelebration}
        remainingCount={Math.max(0, celebrationQueue.length - 1)}
        onClose={() => setCelebrationQueue((prev) => prev.slice(1))}
        onShare={(item) => {
          setCelebrationQueue((prev) => prev.slice(1));
          openShareForAchievement(item.record);
        }}
      />

      <ShareCardDialog
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
        data={shareTarget?.data ?? null}
        defaultTemplate={preferences.defaultCardTemplate}
        isPublic={shareTarget?.isPublic ?? false}
        onTogglePublic={
          shareTarget
            ? (next) =>
                shareTarget.targetType === "achievement"
                  ? toggleAchievementPublic(shareTarget.id, next)
                  : toggleCertificatePublic(shareTarget.id, next)
            : undefined
        }
        onShareRecorded={(channel, tpl) => {
          if (!user || !shareTarget) return;
          void recordAchievementShare(user.uid, {
            targetType: shareTarget.targetType,
            targetId: shareTarget.id,
            channel,
            template: tpl,
          }).catch(() => {});
        }}
      />
    </AchievementContext.Provider>
  );
}

export function useAchievements() {
  const ctx = React.useContext(AchievementContext);
  if (!ctx) {
    throw new Error("useAchievements must be used within AchievementProvider");
  }
  return ctx;
}
