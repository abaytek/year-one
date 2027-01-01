import { connection } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  DEFAULT_EXPERIENCE_SETTINGS,
  type BannerVisibility,
  type UnifiedExperienceSettings,
} from "./types";
import {
  normalizeExperienceSettings,
  resolveActiveExperience,
  type ResolvedActiveExperience,
} from "./resolver";

const EXPERIENCE_TTL_MS = 30_000;

let cachedExperience: { value: UnifiedExperienceSettings; expiresAt: number } | null = null;
let inFlightExperience: Promise<UnifiedExperienceSettings> | null = null;

/** Call after admin publishes new experience/maintenance settings. */
export function invalidateExperienceCache(): void {
  cachedExperience = null;
  inFlightExperience = null;
}

/**
 * Server-only loader for published experience settings with short 30s TTL cache
 * and in-flight deduplication to keep SSR route transitions instant.
 * Uses `performance.now()` for monotonic TTL tracking so Cache Components prerender checks pass cleanly.
 * NEVER exposes `draft_config` or any secrets to public clients.
 */
export async function getPublishedExperienceSettings(): Promise<UnifiedExperienceSettings> {
  const now = performance.now();
  if (cachedExperience && now < cachedExperience.expiresAt) {
    return cachedExperience.value;
  }
  if (inFlightExperience) {
    return inFlightExperience;
  }

  inFlightExperience = (async () => {
    try {
      const admin = getSupabaseAdmin();
      if (!admin) return DEFAULT_EXPERIENCE_SETTINGS;
      const { data, error } = await admin
        .from("app_settings")
        .select(
          "app_name, tagline, logo_url, registration_enabled, maintenance_mode, maintenance_message, default_timezone, featured_challenge_ids, homepage_banner, notification_defaults, appearance, banners, seasonal_campaigns, effects, maintenance_config, published_at, version, updated_at"
        )
        .eq("id", "default")
        .maybeSingle();

      if (error) {
        // Graceful fallback if migration 0004 columns haven't been added yet
        const { data: base } = await admin
          .from("app_settings")
          .select(
            "app_name, tagline, logo_url, registration_enabled, maintenance_mode, maintenance_message, default_timezone, featured_challenge_ids, homepage_banner, notification_defaults, updated_at"
          )
          .eq("id", "default")
          .maybeSingle();
        const normalized = normalizeExperienceSettings(base as Record<string, unknown> | null);
        cachedExperience = { value: normalized, expiresAt: performance.now() + EXPERIENCE_TTL_MS };
        return normalized;
      }

      const normalized = normalizeExperienceSettings(data as Record<string, unknown> | null);
      cachedExperience = { value: normalized, expiresAt: performance.now() + EXPERIENCE_TTL_MS };
      return normalized;
    } catch {
      return cachedExperience?.value ?? DEFAULT_EXPERIENCE_SETTINGS;
    } finally {
      inFlightExperience = null;
    }
  })();

  return inFlightExperience;
}

export async function getServerResolvedExperience(
  scope: BannerVisibility = "all"
): Promise<ResolvedActiveExperience> {
  // Always evaluate live maintenance/seasonal schedules at request time
  await connection();
  const settings = await getPublishedExperienceSettings();
  return resolveActiveExperience(settings, Date.now(), scope);
}
