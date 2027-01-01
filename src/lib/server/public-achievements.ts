import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  ACHIEVEMENT_DEFINITION_MAP,
  type AchievementCategory,
  type AchievementRarity,
  type AchievementTheme,
  type ContributionDay,
} from "@/lib/achievements/definitions";
import { computeContributionLevel, computeDateStreaks } from "@/lib/achievements/engine";
import { addDaysToKey, getTodayKey } from "@/lib/utils";

export interface PublicVerificationPayload {
  found: boolean;
  kind?: "achievement" | "certificate";
  publicId?: string;
  title?: string;
  description?: string;
  category?: AchievementCategory | "challenge_certificate";
  rarity?: AchievementRarity;
  theme?: AchievementTheme;
  icon?: string;
  status?: "verified" | "revoked";
  isPublic?: boolean;
  displayName?: string | null;
  username?: string | null;
  issuedAt?: string;
  challenge?: {
    name: string;
    durationDays: number;
    completedDays: number;
    restDays: number;
    startDate: string;
    completionDate: string;
  };
}

/**
 * Strictly server-side verification lookup.
 * Returns ZERO private user data (no email, no notes, no journal entries, no private habits).
 */
export async function getPublicVerificationById(
  publicId: string
): Promise<PublicVerificationPayload> {
  const admin = getSupabaseAdmin();
  if (!admin || !publicId || publicId.length > 80) {
    return { found: false };
  }

  // 1. Check user_achievements by unguessable public_id
  const { data: ach } = await admin
    .from("user_achievements")
    .select("achievement_id, public_id, status, is_public, unlocked_at, user_id")
    .eq("public_id", publicId)
    .maybeSingle();

  if (ach) {
    if (!ach.is_public) {
      return { found: true, kind: "achievement", isPublic: false, status: ach.status };
    }
    const def = ACHIEVEMENT_DEFINITION_MAP.get(ach.achievement_id as string);
    const { data: pubProfile } = await admin
      .from("public_profiles")
      .select("display_name, username, enabled")
      .eq("user_id", ach.user_id)
      .maybeSingle();

    return {
      found: true,
      kind: "achievement",
      publicId: ach.public_id as string,
      title: def?.name || "Year One Achievement",
      description: def?.description || "Verified milestone achieved on Year One.",
      category: def?.category || "consistency",
      rarity: def?.rarity || "common",
      theme: def?.theme || "indigo",
      icon: def?.icon || "trophy",
      status: ach.status === "revoked" ? "revoked" : "verified",
      isPublic: true,
      displayName: pubProfile?.enabled ? (pubProfile.display_name as string) || null : null,
      username: pubProfile?.enabled ? (pubProfile.username as string) || null : null,
      issuedAt: ach.unlocked_at as string,
    };
  }

  // 2. Check challenge_certificates by unguessable certificate_code
  const { data: cert } = await admin
    .from("challenge_certificates")
    .select(
      "certificate_code, challenge_name, challenge_icon, duration_days, completed_days, rest_days, start_date, completion_date, status, is_public, issued_at, user_id"
    )
    .eq("certificate_code", publicId)
    .maybeSingle();

  if (cert) {
    if (!cert.is_public) {
      return { found: true, kind: "certificate", isPublic: false, status: cert.status };
    }
    const { data: pubProfile } = await admin
      .from("public_profiles")
      .select("display_name, username, enabled")
      .eq("user_id", cert.user_id)
      .maybeSingle();

    return {
      found: true,
      kind: "certificate",
      publicId: cert.certificate_code as string,
      title: `${cert.challenge_name as string} Completed`,
      description: `Verified completion of ${cert.completed_days}/${cert.duration_days} required days.`,
      category: "challenge_certificate",
      rarity: Number(cert.duration_days) >= 75 ? "legendary" : Number(cert.duration_days) >= 30 ? "epic" : "rare",
      theme: "gold",
      icon: (cert.challenge_icon as string) || "trophy",
      status: cert.status === "revoked" ? "revoked" : "verified",
      isPublic: true,
      displayName: pubProfile?.enabled ? (pubProfile.display_name as string) || null : null,
      username: pubProfile?.enabled ? (pubProfile.username as string) || null : null,
      issuedAt: cert.issued_at as string,
      challenge: {
        name: cert.challenge_name as string,
        durationDays: Number(cert.duration_days),
        completedDays: Number(cert.completed_days),
        restDays: Number(cert.rest_days),
        startDate: String(cert.start_date).slice(0, 10),
        completionDate: String(cert.completion_date).slice(0, 10),
      },
    };
  }

  return { found: false };
}

export interface PublicProfilePayload {
  found: boolean;
  profile?: {
    username: string;
    displayName: string;
    bio: string;
    avatarUrl: string | null;
    memberSince: string;
    showCompletedChallenges: boolean;
    showActiveChallenges: boolean;
    showContributionGraph: boolean;
    showStreaks: boolean;
    showAchievements: boolean;
  };
  stats?: {
    achievementCount: number;
    completedChallengesCount: number;
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
  };
  featuredAchievements?: Array<{
    publicId: string;
    name: string;
    description: string;
    category: AchievementCategory;
    rarity: AchievementRarity;
    theme: AchievementTheme;
    icon: string;
    unlockedAt: string;
  }>;
  recentAchievements?: Array<{
    publicId: string;
    name: string;
    description: string;
    category: AchievementCategory;
    rarity: AchievementRarity;
    theme: AchievementTheme;
    icon: string;
    unlockedAt: string;
  }>;
  completedChallenges?: Array<{
    certificateCode: string;
    name: string;
    durationDays: number;
    completedDays: number;
    completionDate: string;
    icon: string;
  }>;
  activeChallenges?: Array<{
    name: string;
    durationDays: number;
    startDate: string;
    category: string;
    icon: string;
  }>;
  contributionDays?: ContributionDay[];
}

/**
 * Strictly privacy-filtered public profile loader.
 * NEVER reads or returns: emails, journal entries, notes, private habits, private goals, or private achievements.
 */
export async function getPublicProfileByUsername(
  username: string
): Promise<PublicProfilePayload> {
  const admin = getSupabaseAdmin();
  const clean = username.trim().toLowerCase();
  if (!admin || !clean || clean.length > 40) return { found: false };

  const { data: pub } = await admin
    .from("public_profiles")
    .select("*")
    .eq("username", clean)
    .eq("enabled", true)
    .maybeSingle();

  if (!pub) return { found: false };
  const uid = pub.user_id as string;
  const todayKey = getTodayKey("UTC");
  const startKey = addDaysToKey(todayKey, -364);

  const showAch = Boolean(pub.show_achievements);
  const showCompleted = Boolean(pub.show_completed_challenges);
  const showActive = Boolean(pub.show_active_challenges);
  const showGraph = Boolean(pub.show_contribution_graph);
  const showStreaks = Boolean(pub.show_streaks);

  const [achRes, certRes, activeChRes, actsRes, habLogsRes, chLogsRes] =
    await Promise.all([
      showAch
        ? admin
            .from("user_achievements")
            .select("achievement_id, public_id, unlocked_at, status")
            .eq("user_id", uid)
            .eq("is_public", true)
            .eq("status", "verified")
            .order("unlocked_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      showCompleted
        ? admin
            .from("challenge_certificates")
            .select("certificate_code, challenge_name, duration_days, completed_days, completion_date, challenge_icon")
            .eq("user_id", uid)
            .eq("is_public", true)
            .eq("status", "verified")
            .order("completion_date", { ascending: false })
        : Promise.resolve({ data: [] }),
      showActive
        ? admin
            .from("challenges")
            .select("name, duration_days, start_date, category, icon")
            .eq("user_id", uid)
            .eq("status", "active")
            .limit(12)
        : Promise.resolve({ data: [] }),
      showGraph || showStreaks
        ? admin
            .from("activities")
            .select("date")
            .eq("user_id", uid)
            .eq("status", "completed")
            .gte("date", startKey)
            .lte("date", todayKey)
        : Promise.resolve({ data: [] }),
      showGraph || showStreaks
        ? admin
            .from("habit_logs")
            .select("date")
            .eq("user_id", uid)
            .eq("completed", true)
            .gte("date", startKey)
            .lte("date", todayKey)
        : Promise.resolve({ data: [] }),
      showGraph || showStreaks
        ? admin
            .from("challenge_logs")
            .select("date, status")
            .eq("user_id", uid)
            .eq("status", "completed")
            .gte("date", startKey)
            .lte("date", todayKey)
        : Promise.resolve({ data: [] }),
    ]);

  // Aggregate ONLY anonymous daily counts (zero private titles/names!)
  const scoreByDate = new Map<string, { t: number; h: number; c: number }>();
  for (const r of actsRes.data ?? []) {
    const d = String(r.date).slice(0, 10);
    const cur = scoreByDate.get(d) ?? { t: 0, h: 0, c: 0 };
    cur.t += 1;
    scoreByDate.set(d, cur);
  }
  for (const r of habLogsRes.data ?? []) {
    const d = String(r.date).slice(0, 10);
    const cur = scoreByDate.get(d) ?? { t: 0, h: 0, c: 0 };
    cur.h += 1;
    scoreByDate.set(d, cur);
  }
  for (const r of chLogsRes.data ?? []) {
    const d = String(r.date).slice(0, 10);
    const cur = scoreByDate.get(d) ?? { t: 0, h: 0, c: 0 };
    cur.c += 1;
    scoreByDate.set(d, cur);
  }

  const activeSet = new Set<string>();
  const contributionDays: ContributionDay[] = [];
  let cursor = startKey;
  for (let i = 0; i < 365; i++) {
    const s = scoreByDate.get(cursor) ?? { t: 0, h: 0, c: 0 };
    const totalScore = Math.round((s.t + s.h + s.c * 2) * 10) / 10;
    if (totalScore > 0) activeSet.add(cursor);
    if (showGraph) {
      contributionDays.push({
        date: cursor,
        tasksCompleted: s.t,
        habitsCompleted: s.h,
        challengeReqsCompleted: s.c,
        trackedEntries: 0,
        totalScore,
        level: computeContributionLevel(totalScore),
      });
    }
    cursor = addDaysToKey(cursor, 1);
  }
  const streaks = computeDateStreaks(activeSet, todayKey);

  const mappedAch = (achRes.data ?? [])
    .map((r) => {
      const def = ACHIEVEMENT_DEFINITION_MAP.get(r.achievement_id as string);
      if (!def) return null;
      return {
        achievementId: def.id,
        publicId: r.public_id as string,
        name: def.name,
        description: def.description,
        category: def.category,
        rarity: def.rarity,
        theme: def.theme,
        icon: def.icon,
        unlockedAt: r.unlocked_at as string,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const featuredIds = new Set(
    Array.isArray(pub.featured_achievement_ids)
      ? (pub.featured_achievement_ids as string[])
      : []
  );
  const featured = mappedAch
    .filter((a) => featuredIds.has(a.achievementId))
    .map((a) => ({
      publicId: a.publicId,
      name: a.name,
      description: a.description,
      category: a.category,
      rarity: a.rarity,
      theme: a.theme,
      icon: a.icon,
      unlockedAt: a.unlockedAt,
    }));

  return {
    found: true,
    profile: {
      username: pub.username as string,
      displayName: (pub.display_name as string) || (pub.username as string),
      bio: (pub.bio as string) || "",
      avatarUrl: (pub.avatar_url as string | null) ?? null,
      memberSince: (pub.created_at as string) || new Date().toISOString(),
      showCompletedChallenges: showCompleted,
      showActiveChallenges: showActive,
      showContributionGraph: showGraph,
      showStreaks,
      showAchievements: showAch,
    },
    stats: {
      achievementCount: mappedAch.length,
      completedChallengesCount: (certRes.data ?? []).length,
      currentStreak: showStreaks ? streaks.current : 0,
      longestStreak: showStreaks ? streaks.longest : 0,
      totalActiveDays: showStreaks || showGraph ? activeSet.size : 0,
    },
    featuredAchievements: featured.length > 0 ? featured : mappedAch.slice(0, 3).map((a) => ({
      publicId: a.publicId,
      name: a.name,
      description: a.description,
      category: a.category,
      rarity: a.rarity,
      theme: a.theme,
      icon: a.icon,
      unlockedAt: a.unlockedAt,
    })),
    recentAchievements: mappedAch.slice(0, 12).map((a) => ({
      publicId: a.publicId,
      name: a.name,
      description: a.description,
      category: a.category,
      rarity: a.rarity,
      theme: a.theme,
      icon: a.icon,
      unlockedAt: a.unlockedAt,
    })),
    completedChallenges: (certRes.data ?? []).map((c) => ({
      certificateCode: c.certificate_code as string,
      name: c.challenge_name as string,
      durationDays: Number(c.duration_days),
      completedDays: Number(c.completed_days),
      completionDate: String(c.completion_date).slice(0, 10),
      icon: (c.challenge_icon as string) || "trophy",
    })),
    activeChallenges: (activeChRes.data ?? []).map((c) => ({
      name: c.name as string,
      durationDays: Number(c.duration_days),
      startDate: String(c.start_date).slice(0, 10),
      category: (c.category as string) || "custom",
      icon: (c.icon as string) || "trophy",
    })),
    contributionDays: showGraph ? contributionDays : [],
  };
}
