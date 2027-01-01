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

/**
 * Server-only loader for published experience settings.
 * NEVER exposes `draft_config` or any secrets to public clients.
 */
export async function getPublishedExperienceSettings(): Promise<UnifiedExperienceSettings> {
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
      return normalizeExperienceSettings(base as Record<string, unknown> | null);
    }

    return normalizeExperienceSettings(data as Record<string, unknown> | null);
  } catch {
    return DEFAULT_EXPERIENCE_SETTINGS;
  }
}

export async function getServerResolvedExperience(
  scope: BannerVisibility = "all"
): Promise<ResolvedActiveExperience> {
  const settings = await getPublishedExperienceSettings();
  return resolveActiveExperience(settings, Date.now(), scope);
}
