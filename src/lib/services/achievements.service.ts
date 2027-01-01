import { requireSupabase } from "@/lib/supabase/client";
import { generateId } from "@/lib/utils";
import {
  DEFAULT_ACHIEVEMENT_PREFERENCES,
  DEFAULT_PUBLIC_PROFILE,
  normalizeUsername,
  USERNAME_REGEX,
  type AchievementDefinition,
  type AchievementPreferences,
  type CardTemplateId,
  type ChallengeCertificate,
  type PublicProfileSettings,
  type UserAchievement,
} from "@/lib/achievements/definitions";
import type { CertificateEligibility } from "@/lib/achievements/engine";
import type { UserChallenge } from "@/lib/types";

type Row = Record<string, unknown>;

function generatePublicToken(prefix: string): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}_${hex}`;
}

function fromUserAchievementRow(r: Row): UserAchievement {
  return {
    id: r.id as string,
    achievementId: r.achievement_id as string,
    publicId: r.public_id as string,
    status: (r.status as "verified" | "revoked") || "verified",
    isPublic: Boolean(r.is_public),
    context: (r.context as Record<string, string | number | boolean | null>) ?? {},
    unlockedAt: (r.unlocked_at as string) || new Date().toISOString(),
    updatedAt: (r.updated_at as string) || new Date().toISOString(),
  };
}

function fromCertificateRow(r: Row): ChallengeCertificate {
  return {
    id: r.id as string,
    challengeId: r.challenge_id as string,
    attemptNumber: Number(r.attempt_number ?? 1),
    certificateCode: r.certificate_code as string,
    challengeName: (r.challenge_name as string) || "Challenge",
    challengeIcon: (r.challenge_icon as string) || "trophy",
    challengeColor: (r.challenge_color as string) || "#8B5CF6",
    durationDays: Number(r.duration_days ?? 1),
    completedDays: Number(r.completed_days ?? 1),
    restDays: Number(r.rest_days ?? 0),
    missedDays: Number(r.missed_days ?? 0),
    startDate: String(r.start_date ?? "").slice(0, 10),
    completionDate: String(r.completion_date ?? "").slice(0, 10),
    status: (r.status as "verified" | "revoked") || "verified",
    isPublic: Boolean(r.is_public),
    issuedAt: (r.issued_at as string) || new Date().toISOString(),
    updatedAt: (r.updated_at as string) || new Date().toISOString(),
  };
}

function fromPublicProfileRow(r: Row): PublicProfileSettings {
  return {
    userId: r.user_id as string,
    username: (r.username as string | null) ?? null,
    displayName: (r.display_name as string) || "",
    bio: (r.bio as string) || "",
    avatarUrl: (r.avatar_url as string | null) ?? null,
    enabled: Boolean(r.enabled),
    showCompletedChallenges: Boolean(r.show_completed_challenges ?? true),
    showActiveChallenges: Boolean(r.show_active_challenges ?? false),
    showContributionGraph: Boolean(r.show_contribution_graph ?? true),
    showStreaks: Boolean(r.show_streaks ?? true),
    showAchievements: Boolean(r.show_achievements ?? true),
    featuredAchievementIds: Array.isArray(r.featured_achievement_ids)
      ? (r.featured_achievement_ids as string[])
      : [],
    createdAt: r.created_at as string | undefined,
    updatedAt: r.updated_at as string | undefined,
  };
}

function fromPrefsRow(r: Row): AchievementPreferences {
  return {
    celebrationsEnabled: Boolean(r.celebrations_enabled ?? true),
    defaultShareable: Boolean(r.default_shareable ?? false),
    defaultCardTemplate:
      (r.default_card_template as CardTemplateId) || "premium_gradient",
  };
}

// ============================================================================
// READS
// ============================================================================

export async function listUserAchievements(uid: string): Promise<UserAchievement[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("user_achievements")
    .select("*")
    .eq("user_id", uid)
    .order("unlocked_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromUserAchievementRow);
}

export async function listChallengeCertificates(
  uid: string
): Promise<ChallengeCertificate[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("challenge_certificates")
    .select("*")
    .eq("user_id", uid)
    .order("issued_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromCertificateRow);
}

export async function getPublicProfileSettings(
  uid: string
): Promise<PublicProfileSettings> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("public_profiles")
    .select("*")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw error;
  return data ? fromPublicProfileRow(data) : { ...DEFAULT_PUBLIC_PROFILE };
}

export async function getAchievementPreferences(
  uid: string
): Promise<AchievementPreferences> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("achievement_preferences")
    .select("*")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw error;
  return data ? fromPrefsRow(data) : { ...DEFAULT_ACHIEVEMENT_PREFERENCES };
}

// ============================================================================
// UNLOCK & CERTIFICATES (Deduplicated & Strictly Verified)
// ============================================================================

export async function unlockAchievements(
  uid: string,
  defs: AchievementDefinition[],
  defaultShareable: boolean
): Promise<UserAchievement[]> {
  if (defs.length === 0) return [];
  const supabase = requireSupabase();
  const now = new Date().toISOString();

  const rows = defs.map((def) => ({
    id: generateId("uach"),
    user_id: uid,
    achievement_id: def.id,
    public_id: generatePublicToken("yoa"),
    status: "verified",
    is_public: defaultShareable ? def.defaultShareable : false,
    context: {
      target: def.targetValue,
      category: def.category,
    },
    unlocked_at: now,
    updated_at: now,
  }));

  // `ignoreDuplicates: true` on (user_id, achievement_id) guarantees zero duplicate unlocks
  const { data, error } = await supabase
    .from("user_achievements")
    .upsert(rows, { onConflict: "user_id,achievement_id", ignoreDuplicates: true })
    .select("*");

  if (error) throw error;
  return (data ?? []).map(fromUserAchievementRow);
}

export async function setAchievementVisibility(
  uid: string,
  id: string,
  isPublic: boolean
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("user_achievements")
    .update({ is_public: isPublic, updated_at: new Date().toISOString() })
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function issueVerifiedChallengeCertificate(
  uid: string,
  challenge: UserChallenge,
  eligibility: CertificateEligibility,
  isPublic = false
): Promise<ChallengeCertificate | null> {
  if (!eligibility.eligible) return null;
  const supabase = requireSupabase();
  const now = new Date().toISOString();

  const row = {
    id: generateId("cert"),
    user_id: uid,
    challenge_id: challenge.id,
    attempt_number: challenge.attemptNumber,
    certificate_code: generatePublicToken("yoc"),
    challenge_name: challenge.name,
    challenge_icon: challenge.icon || "trophy",
    challenge_color: challenge.color || "#8B5CF6",
    duration_days: challenge.durationDays,
    completed_days: eligibility.completedDays,
    rest_days: eligibility.restDays,
    missed_days: eligibility.missedDays,
    start_date: challenge.startDate,
    completion_date: eligibility.completionDate,
    status: "verified",
    is_public: isPublic,
    issued_at: now,
    updated_at: now,
  };

  const { data, error } = await supabase
    .from("challenge_certificates")
    .upsert(row, {
      onConflict: "user_id,challenge_id,attempt_number",
      ignoreDuplicates: true,
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  return data ? fromCertificateRow(data) : null;
}

export async function setCertificateVisibility(
  uid: string,
  id: string,
  isPublic: boolean
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenge_certificates")
    .update({ is_public: isPublic, updated_at: new Date().toISOString() })
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

// ============================================================================
// PUBLIC PROFILE & PREFERENCES
// ============================================================================

export async function savePublicProfileSettings(
  uid: string,
  settings: PublicProfileSettings
): Promise<PublicProfileSettings> {
  const cleanUsername = settings.username ? normalizeUsername(settings.username) : null;
  if (settings.enabled && (!cleanUsername || !USERNAME_REGEX.test(cleanUsername))) {
    throw new Error(
      "Choose a valid username (3–30 lowercase letters, numbers, hyphens, or underscores) before enabling your public profile."
    );
  }
  if (cleanUsername && !USERNAME_REGEX.test(cleanUsername)) {
    throw new Error(
      "Username must be 3–30 characters starting with a letter or number."
    );
  }

  const supabase = requireSupabase();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("public_profiles")
    .upsert(
      {
        user_id: uid,
        username: cleanUsername || null,
        display_name: settings.displayName.trim().slice(0, 80),
        bio: settings.bio.trim().slice(0, 280),
        avatar_url: settings.avatarUrl?.trim() || null,
        enabled: settings.enabled,
        show_completed_challenges: settings.showCompletedChallenges,
        show_active_challenges: settings.showActiveChallenges,
        show_contribution_graph: settings.showContributionGraph,
        show_streaks: settings.showStreaks,
        show_achievements: settings.showAchievements,
        featured_achievement_ids: settings.featuredAchievementIds.slice(0, 6),
        updated_at: now,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    if (/unique|duplicate/i.test(error.message)) {
      throw new Error("That username is already taken. Try another one.");
    }
    throw error;
  }
  return fromPublicProfileRow(data);
}

export async function checkUsernameAvailability(
  username: string,
  currentUid?: string
): Promise<{ available: boolean; normalized: string; error?: string }> {
  const normalized = normalizeUsername(username);
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      available: false,
      normalized,
      error: "3–30 chars: lowercase letters, numbers, '-' or '_'.",
    };
  }
  const res = await fetch(
    `/api/profiles/check-username?username=${encodeURIComponent(normalized)}${
      currentUid ? `&uid=${encodeURIComponent(currentUid)}` : ""
    }`
  );
  const data = (await res.json().catch(() => ({}))) as {
    available?: boolean;
    error?: string;
  };
  if (!res.ok) {
    return { available: false, normalized, error: data.error };
  }
  return { available: Boolean(data.available), normalized };
}

export async function saveAchievementPreferences(
  uid: string,
  prefs: AchievementPreferences
): Promise<AchievementPreferences> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("achievement_preferences")
    .upsert(
      {
        user_id: uid,
        celebrations_enabled: prefs.celebrationsEnabled,
        default_shareable: prefs.defaultShareable,
        default_card_template: prefs.defaultCardTemplate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();
  if (error) throw error;
  return fromPrefsRow(data);
}

export async function recordAchievementShare(
  uid: string,
  params: {
    targetType: "achievement" | "certificate" | "profile";
    targetId: string;
    channel: string;
    template?: string;
  }
): Promise<void> {
  const supabase = requireSupabase();
  await supabase.from("achievement_shares").insert({
    id: generateId("shr"),
    user_id: uid,
    target_type: params.targetType,
    target_id: params.targetId,
    channel: params.channel,
    template: params.template ?? null,
  });
}
