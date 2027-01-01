import {
  DEFAULT_APPEARANCE,
  DEFAULT_EFFECTS,
  DEFAULT_EXPERIENCE_SETTINGS,
  DEFAULT_MAINTENANCE,
  type AnnouncementBannerConfig,
  type AppearanceConfig,
  type BannerVisibility,
  type MaintenanceConfig,
  type ScheduleWindow,
  type SeasonalCampaign,
  type UnifiedExperienceSettings,
  type VisualEffectsConfig,
} from "./types";

/**
 * Converts a local calendar date (`YYYY-MM-DD`) + time (`HH:mm`) in an IANA
 * timezone to an exact UTC epoch timestamp (ms), handling DST safely without
 * relying on the browser's timezone.
 */
export function zonedDateTimeToUtcMs(
  dateStr: string,
  timeStr: string,
  timeZone: string
): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : "00:00";
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = cleanTime.split(":").map(Number);
  const tz = timeZone || "UTC";

  const approxUtc = Date.UTC(y, m - 1, d, hh, mm, 0);
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date(approxUtc));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
    const tzYear = get("year");
    const tzMonth = get("month");
    const tzDay = get("day");
    const tzHour = get("hour") === 24 ? 0 : get("hour");
    const tzMin = get("minute");
    const tzAsUtc = Date.UTC(tzYear, tzMonth - 1, tzDay, tzHour, tzMin, 0);
    const offsetMs = tzAsUtc - approxUtc;
    return approxUtc - offsetMs;
  } catch {
    return approxUtc;
  }
}

export type ScheduleStatus = "active" | "scheduled" | "expired" | "always";

export function evaluateScheduleStatus(
  schedule: ScheduleWindow | undefined,
  nowMs: number = Date.now()
): ScheduleStatus {
  if (!schedule || (!schedule.startDate && !schedule.endDate)) {
    return "always";
  }
  const tz = schedule.timezone || "UTC";
  const startMs = schedule.startDate
    ? zonedDateTimeToUtcMs(schedule.startDate, schedule.startTime || "00:00", tz)
    : null;
  const endMs = schedule.endDate
    ? zonedDateTimeToUtcMs(schedule.endDate, schedule.endTime || "23:59", tz)
    : null;

  if (startMs !== null && nowMs < startMs) return "scheduled";
  if (endMs !== null && nowMs > endMs) return "expired";
  return "active";
}

export function isWindowActive(
  schedule: ScheduleWindow | undefined,
  nowMs: number = Date.now()
): boolean {
  const status = evaluateScheduleStatus(schedule, nowMs);
  return status === "active" || status === "always";
}

export function normalizeExperienceSettings(
  raw: Record<string, unknown> | null | undefined
): UnifiedExperienceSettings {
  if (!raw) return DEFAULT_EXPERIENCE_SETTINGS;

  const rawApp = (raw.appearance as Partial<AppearanceConfig>) || {};
  const rawEff = (raw.effects as Partial<VisualEffectsConfig>) || {};
  const rawMaint = (raw.maintenance_config as Partial<MaintenanceConfig>) || {};
  const legacyBanner = raw.homepage_banner as
    | { enabled?: boolean; text?: string; href?: string }
    | undefined;

  let banners = Array.isArray(raw.banners)
    ? (raw.banners as AnnouncementBannerConfig[])
    : [];

  // Seamlessly preserve legacy single `homepage_banner` if banners array is empty
  if (banners.length === 0 && legacyBanner?.text) {
    banners = [
      {
        id: "legacy_homepage_banner",
        title: legacyBanner.text,
        description: "",
        type: "general",
        ctaText: legacyBanner.href ? "Learn more" : "",
        ctaUrl: legacyBanner.href || "",
        icon: "sparkles",
        backgroundImage: "",
        gradient: DEFAULT_APPEARANCE.secondaryGradient,
        textColor: "#FFFFFF",
        visibility: "all",
        priority: 10,
        dismissible: true,
        allowMultiple: false,
        enabled: Boolean(legacyBanner.enabled),
        status: legacyBanner.enabled ? "published" : "draft",
        schedule: {
          startDate: "",
          startTime: "00:00",
          endDate: "",
          endTime: "23:59",
          timezone: (raw.default_timezone as string) || "Africa/Addis_Ababa",
        },
        updatedAt: (raw.updated_at as string) || new Date().toISOString(),
      },
    ];
  }

  return {
    appName: (raw.app_name as string) || DEFAULT_EXPERIENCE_SETTINGS.appName,
    tagline: (raw.tagline as string) || DEFAULT_EXPERIENCE_SETTINGS.tagline,
    logoUrl: (raw.logo_url as string) || "",
    registrationEnabled: raw.registration_enabled !== false,
    defaultTimezone: (raw.default_timezone as string) || "Africa/Addis_Ababa",
    featuredChallengeIds: Array.isArray(raw.featured_challenge_ids)
      ? (raw.featured_challenge_ids as string[])
      : [],
    notificationDefaults: {
      ...DEFAULT_EXPERIENCE_SETTINGS.notificationDefaults,
      ...((raw.notification_defaults as Partial<UnifiedExperienceSettings["notificationDefaults"]>) || {}),
    },
    appearance: {
      ...DEFAULT_APPEARANCE,
      ...rawApp,
    },
    banners,
    seasonalCampaigns: Array.isArray(raw.seasonal_campaigns)
      ? (raw.seasonal_campaigns as SeasonalCampaign[])
      : [],
    effects: {
      snow: { ...DEFAULT_EFFECTS.snow, ...(rawEff.snow || {}) },
      confetti: { ...DEFAULT_EFFECTS.confetti, ...(rawEff.confetti || {}) },
      decorations: { ...DEFAULT_EFFECTS.decorations, ...(rawEff.decorations || {}) },
    },
    maintenance: {
      ...DEFAULT_MAINTENANCE,
      ...rawMaint,
      enabled:
        typeof rawMaint.enabled === "boolean"
          ? rawMaint.enabled
          : Boolean(raw.maintenance_mode),
      manualMode:
        rawMaint.manualMode || (raw.maintenance_mode ? "on" : "off"),
      description:
        rawMaint.description ||
        (raw.maintenance_message as string) ||
        DEFAULT_MAINTENANCE.description,
      schedule: {
        ...DEFAULT_MAINTENANCE.schedule,
        ...(rawMaint.schedule || {}),
      },
    },
    updatedAt: (raw.updated_at as string) || undefined,
    publishedAt: (raw.published_at as string | null) ?? null,
    version: Number(raw.version ?? 1),
    hasDraft: Boolean(raw.draft_config),
  };
}

export interface ResolvedActiveExperience {
  appName: string;
  tagline: string;
  logoUrl: string;
  registrationEnabled: boolean;
  defaultTimezone: string;
  appearance: AppearanceConfig;
  effects: VisualEffectsConfig;
  activeCampaign: SeasonalCampaign | null;
  activeBanners: AnnouncementBannerConfig[];
  maintenanceActive: boolean;
  maintenance: MaintenanceConfig;
  computedAt: string;
}

export function resolveActiveExperience(
  settings: UnifiedExperienceSettings,
  nowMs: number = Date.now(),
  scope: BannerVisibility = "all"
): ResolvedActiveExperience {
  // 1. Maintenance mode (manual override OR active schedule window)
  const m = settings.maintenance;
  const maintenanceActive =
    m.manualMode === "on" ||
    (m.manualMode === "auto" &&
      Boolean(m.schedule.startDate || m.schedule.endDate) &&
      isWindowActive(m.schedule, nowMs)) ||
    (m.manualMode !== "off" && m.enabled);

  // 2. Active seasonal campaign (highest priority wins)
  const activeCampaign =
    settings.seasonalCampaigns
      .filter((c) => {
        if (!c.enabled || c.manualOverride === "force_off") return false;
        if (c.manualOverride === "force_on") return true;
        return isWindowActive(c.schedule, nowMs);
      })
      .sort((a, b) => (b.priority || 0) - (a.priority || 0))[0] ?? null;

  // 3. Merge campaign overrides onto appearance & effects
  const appearance: AppearanceConfig = activeCampaign
    ? {
        ...settings.appearance,
        primaryGradient: activeCampaign.primaryGradient || settings.appearance.primaryGradient,
      }
    : settings.appearance;

  const effects: VisualEffectsConfig = activeCampaign
    ? {
        snow: {
          ...settings.effects.snow,
          enabled: activeCampaign.enableSnow || settings.effects.snow.enabled,
          style: activeCampaign.snowStyle || settings.effects.snow.style,
        },
        confetti: {
          ...settings.effects.confetti,
          enabled: activeCampaign.enableConfetti || settings.effects.confetti.enabled,
        },
        decorations: {
          ...settings.effects.decorations,
          holidayIcons: activeCampaign.enableDecorations || settings.effects.decorations.holidayIcons,
          floatingDecorations:
            activeCampaign.enableDecorations || settings.effects.decorations.floatingDecorations,
          seasonalPattern:
            activeCampaign.seasonalPattern !== "none"
              ? activeCampaign.seasonalPattern
              : settings.effects.decorations.seasonalPattern,
          accentEmoji: activeCampaign.accentEmoji || settings.effects.decorations.accentEmoji,
        },
      }
    : settings.effects;

  // 4. Filter active published banners by visibility & schedule, sorted by priority
  const eligibleBanners = settings.banners
    .filter((b) => {
      if (!b.enabled) return false;
      if (b.status === "draft") return false;
      if (scope !== "all" && b.visibility !== "all" && b.visibility !== scope) {
        return false;
      }
      return isWindowActive(b.schedule, nowMs);
    })
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));

  const allowMultiple = eligibleBanners.some((b) => b.allowMultiple);
  const activeBanners = allowMultiple
    ? eligibleBanners.slice(0, 3)
    : eligibleBanners.slice(0, 1);

  return {
    appName: settings.appName,
    tagline: settings.tagline,
    logoUrl: settings.logoUrl,
    registrationEnabled: settings.registrationEnabled,
    defaultTimezone: settings.defaultTimezone,
    appearance,
    effects,
    activeCampaign,
    activeBanners,
    maintenanceActive,
    maintenance: m,
    computedAt: new Date(nowMs).toISOString(),
  };
}
