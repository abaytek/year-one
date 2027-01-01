export type BannerType =
  | "general"
  | "holiday"
  | "feature"
  | "maintenance"
  | "community"
  | "promotional";

export type BannerVisibility = "all" | "landing" | "app";

export type BannerPlacement =
  | "top_bar"
  | "landing_hero"
  | "dashboard_top"
  | "floating_bottom";

export type HolidayPresetId =
  | "new_year"
  | "christmas"
  | "ethiopian_christmas"
  | "ethiopian_new_year"
  | "easter"
  | "eid"
  | "custom";

export interface ScheduleWindow {
  startDate: string; // YYYY-MM-DD or ""
  startTime: string; // HH:mm or ""
  endDate: string; // YYYY-MM-DD or ""
  endTime: string; // HH:mm or ""
  timezone: string; // IANA timezone
}

export interface AnnouncementBannerConfig {
  id: string;
  title: string;
  description: string;
  type: BannerType;
  badgeText?: string;
  ctaText: string;
  ctaUrl: string;
  icon: string;
  backgroundImage: string;
  gradient: string;
  textColor: string;
  visibility: BannerVisibility;
  placement?: BannerPlacement;
  priority: number; // higher shows first
  dismissible: boolean;
  allowMultiple: boolean;
  enabled: boolean;
  status: "draft" | "published" | "scheduled";
  schedule: ScheduleWindow;
  updatedAt: string;
}

export const BANNER_TYPE_META: Record<
  BannerType,
  { label: string; description: string; badgeClass: string; defaultGradient: string; defaultBadge: string }
> = {
  general: {
    label: "General",
    description: "Standard workspace or product update",
    badgeClass: "bg-indigo-500/18 text-indigo-300 border-indigo-400/40",
    defaultGradient: "linear-gradient(90deg, #1919B6 0%, #4748CF 55%, #8B5CF6 100%)",
    defaultBadge: "INFO",
  },
  holiday: {
    label: "Holiday",
    description: "Seasonal & celebration greeting",
    badgeClass: "bg-amber-500/18 text-amber-300 border-amber-400/40",
    defaultGradient: "linear-gradient(90deg, #92400E 0%, #B45309 50%, #F59E0B 100%)",
    defaultBadge: "HOLIDAY",
  },
  feature: {
    label: "New Feature",
    description: "Highlight a newly shipped tool or upgrade",
    badgeClass: "bg-violet-500/18 text-violet-300 border-violet-400/40",
    defaultGradient: "linear-gradient(90deg, #312E81 0%, #5B21B6 55%, #8B5CF6 100%)",
    defaultBadge: "NEW",
  },
  promotional: {
    label: "Promo",
    description: "Campaign, event, or challenge spotlight",
    badgeClass: "bg-emerald-500/18 text-emerald-300 border-emerald-400/40",
    defaultGradient: "linear-gradient(90deg, #065F46 0%, #4E7D32 55%, #84B862 100%)",
    defaultBadge: "PROMO",
  },
  community: {
    label: "Community",
    description: "Community milestone or group challenge",
    badgeClass: "bg-sky-500/18 text-sky-300 border-sky-400/40",
    defaultGradient: "linear-gradient(90deg, #0C4A6E 0%, #1D4ED8 55%, #6366F1 100%)",
    defaultBadge: "EVENT",
  },
  maintenance: {
    label: "Maintenance",
    description: "Advance notice of planned downtime",
    badgeClass: "bg-red-500/18 text-red-300 border-red-400/40",
    defaultGradient: "linear-gradient(90deg, #7F1D1D 0%, #991B1B 55%, #B45309 100%)",
    defaultBadge: "NOTICE",
  },
};

export const BANNER_PLACEMENT_META: Record<
  BannerPlacement,
  { label: string; locationDesc: string }
> = {
  top_bar: {
    label: "Top Announcement Bar",
    locationDesc: "Full-width strip pinned at the top of pages",
  },
  landing_hero: {
    label: "Landing Page Strip",
    locationDesc: "Shown on the public homepage (/)",
  },
  dashboard_top: {
    label: "Inside App Banner",
    locationDesc: "Shown inside logged-in workspace routes (/dashboard, /habits, ...)",
  },
  floating_bottom: {
    label: "Floating Promo Card",
    locationDesc: "Dismissible card anchored in the bottom-right corner",
  },
};

export interface SnowEffectConfig {
  enabled: boolean;
  style: "snow" | "ice";
  intensity: number; // 1..100
  particleSize: number; // 1..8 px
  speed: number; // 1..10
  wind: number; // -5..5
  opacity: number; // 0.1..1
  durationSeconds: number; // 0 = continuous while active
  mobilePerformanceMode: boolean;
}

export interface ConfettiEffectConfig {
  enabled: boolean;
  triggers: Array<"holiday" | "achievement" | "goal">;
  particleCount: number; // 20..200
  durationMs: number; // 800..6000
  palette: string[];
  intensity: "subtle" | "balanced" | "festive";
}

export interface DecorationsConfig {
  holidayIcons: boolean;
  floatingDecorations: boolean;
  seasonalPattern: "none" | "stars" | "flakes" | "sparkles" | "geometric";
  decorativeCorners: boolean;
  celebrationOverlay: boolean;
  accentEmoji: string;
}

export interface VisualEffectsConfig {
  snow: SnowEffectConfig;
  confetti: ConfettiEffectConfig;
  decorations: DecorationsConfig;
}

export interface AppearanceConfig {
  primaryGradient: string;
  secondaryGradient: string;
  backgroundGradient: string;
  gradientDirection: "to right" | "to bottom right" | "to bottom" | "135deg";
  gradientIntensity: number; // 0..100
  animatedGradient: boolean;
  animationSpeedSeconds: number; // 6..30
}

export interface SeasonalCampaign {
  id: string;
  name: string;
  description: string;
  preset: HolidayPresetId;
  enabled: boolean;
  manualOverride: "auto" | "force_on" | "force_off";
  priority: number;
  schedule: ScheduleWindow;
  themeLabel: string;
  primaryGradient: string;
  accentEmoji: string;
  enableSnow: boolean;
  snowStyle: "snow" | "ice";
  enableConfetti: boolean;
  enableDecorations: boolean;
  seasonalPattern: DecorationsConfig["seasonalPattern"];
  linkedBannerId?: string;
}

export interface MaintenanceConfig {
  enabled: boolean;
  manualMode: "auto" | "on" | "off";
  title: string;
  description: string;
  estimatedCompletion: string;
  backgroundGradient: string;
  logoUrl: string;
  illustration: "sparkles" | "wrench" | "clock" | "none";
  supportEmail: string;
  supportUrl: string;
  statusMessage: string;
  schedule: ScheduleWindow;
}

export interface NotificationDefaultsConfig {
  dailyReminder: boolean;
  emailWelcome: boolean;
  defaultChannel: "email" | "sms" | "both";
}

export interface UnifiedExperienceSettings {
  appName: string;
  tagline: string;
  logoUrl: string;
  registrationEnabled: boolean;
  defaultTimezone: string;
  featuredChallengeIds: string[];
  notificationDefaults: NotificationDefaultsConfig;
  appearance: AppearanceConfig;
  banners: AnnouncementBannerConfig[];
  seasonalCampaigns: SeasonalCampaign[];
  effects: VisualEffectsConfig;
  maintenance: MaintenanceConfig;
  updatedAt?: string;
  publishedAt?: string | null;
  version?: number;
  hasDraft?: boolean;
}

export const EMPTY_SCHEDULE: ScheduleWindow = {
  startDate: "",
  startTime: "00:00",
  endDate: "",
  endTime: "23:59",
  timezone: "Africa/Addis_Ababa",
};

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  primaryGradient: "linear-gradient(135deg, #1919B6 0%, #4748CF 50%, #8B5CF6 100%)",
  secondaryGradient: "linear-gradient(90deg, #4748CF 0%, #8B5CF6 100%)",
  backgroundGradient: "radial-gradient(ellipse at top, rgba(71, 72, 207, 0.14), transparent 60%)",
  gradientDirection: "135deg",
  gradientIntensity: 35,
  animatedGradient: false,
  animationSpeedSeconds: 14,
};

export const DEFAULT_EFFECTS: VisualEffectsConfig = {
  snow: {
    enabled: false,
    style: "snow",
    intensity: 40,
    particleSize: 3,
    speed: 3,
    wind: 0.6,
    opacity: 0.65,
    durationSeconds: 0,
    mobilePerformanceMode: true,
  },
  confetti: {
    enabled: true,
    triggers: ["achievement", "goal", "holiday"],
    particleCount: 90,
    durationMs: 2600,
    palette: ["#4748CF", "#8B5CF6", "#629543", "#F59E0B", "#F5F5F7"],
    intensity: "balanced",
  },
  decorations: {
    holidayIcons: false,
    floatingDecorations: false,
    seasonalPattern: "none",
    decorativeCorners: false,
    celebrationOverlay: false,
    accentEmoji: "✨",
  },
};

export const DEFAULT_MAINTENANCE: MaintenanceConfig = {
  enabled: false,
  manualMode: "off",
  title: "We're making things better.",
  description: "Your productivity workspace is getting an upgrade. We'll be back shortly.",
  estimatedCompletion: "",
  backgroundGradient: "linear-gradient(135deg, #07070D 0%, #12122B 50%, #09090D 100%)",
  logoUrl: "",
  illustration: "sparkles",
  supportEmail: "",
  supportUrl: "",
  statusMessage: "",
  schedule: { ...EMPTY_SCHEDULE },
};

export const DEFAULT_EXPERIENCE_SETTINGS: UnifiedExperienceSettings = {
  appName: "Year One",
  tagline: "Make Every Day Count.",
  logoUrl: "",
  registrationEnabled: true,
  defaultTimezone: "Africa/Addis_Ababa",
  featuredChallengeIds: [],
  notificationDefaults: {
    dailyReminder: false,
    emailWelcome: true,
    defaultChannel: "email",
  },
  appearance: DEFAULT_APPEARANCE,
  banners: [],
  seasonalCampaigns: [],
  effects: DEFAULT_EFFECTS,
  maintenance: DEFAULT_MAINTENANCE,
};

/**
 * Curated holiday presets — admins ALWAYS configure exact dates & timezone.
 * Zero hardcoded calendar assumptions (supports Ethiopian & lunar holidays too!).
 */
export const HOLIDAY_PRESETS: Array<{
  id: HolidayPresetId;
  label: string;
  description: string;
  accentEmoji: string;
  primaryGradient: string;
  enableSnow: boolean;
  snowStyle: "snow" | "ice";
  enableConfetti: boolean;
  seasonalPattern: DecorationsConfig["seasonalPattern"];
}> = [
  {
    id: "new_year",
    label: "New Year",
    description: "Crisp indigo-gold kickoff celebration for a fresh year.",
    accentEmoji: "🎆",
    primaryGradient: "linear-gradient(135deg, #1919B6 0%, #4748CF 50%, #F59E0B 100%)",
    enableSnow: false,
    snowStyle: "ice",
    enableConfetti: true,
    seasonalPattern: "sparkles",
  },
  {
    id: "christmas",
    label: "Christmas",
    description: "Warm pine-green & soft snow winter atmosphere.",
    accentEmoji: "🎄",
    primaryGradient: "linear-gradient(135deg, #1F4E35 0%, #3E6B24 55%, #B45309 100%)",
    enableSnow: true,
    snowStyle: "snow",
    enableConfetti: false,
    seasonalPattern: "flakes",
  },
  {
    id: "ethiopian_christmas",
    label: "Ethiopian Christmas (Genna)",
    description: "Set exact Genna campaign dates in Africa/Addis_Ababa or your timezone.",
    accentEmoji: "✨",
    primaryGradient: "linear-gradient(135deg, #166534 0%, #CA8A04 55%, #991B1B 100%)",
    enableSnow: false,
    snowStyle: "snow",
    enableConfetti: true,
    seasonalPattern: "stars",
  },
  {
    id: "ethiopian_new_year",
    label: "Ethiopian New Year (Enkutatash)",
    description: "Golden Adey Abeba inspired seasonal celebration with exact dates.",
    accentEmoji: "🌼",
    primaryGradient: "linear-gradient(135deg, #4E7D32 0%, #CA8A04 55%, #F59E0B 100%)",
    enableSnow: false,
    snowStyle: "snow",
    enableConfetti: true,
    seasonalPattern: "sparkles",
  },
  {
    id: "easter",
    label: "Easter / Fasika",
    description: "Soft renewal palette — configure Gregorian or Ethiopian Fasika dates.",
    accentEmoji: "🕊️",
    primaryGradient: "linear-gradient(135deg, #4748CF 0%, #8B5CF6 55%, #629543 100%)",
    enableSnow: false,
    snowStyle: "snow",
    enableConfetti: false,
    seasonalPattern: "stars",
  },
  {
    id: "eid",
    label: "Eid",
    description: "Serene emerald & gold crescent theme — set exact lunar calendar dates.",
    accentEmoji: "🌙",
    primaryGradient: "linear-gradient(135deg, #065F46 0%, #4E7D32 55%, #D97706 100%)",
    enableSnow: false,
    snowStyle: "ice",
    enableConfetti: true,
    seasonalPattern: "geometric",
  },
  {
    id: "custom",
    label: "Custom Celebration",
    description: "Build any community event, launch week, or personal milestone theme.",
    accentEmoji: "🎉",
    primaryGradient: "linear-gradient(135deg, #1919B6 0%, #4748CF 50%, #8B5CF6 100%)",
    enableSnow: false,
    snowStyle: "snow",
    enableConfetti: false,
    seasonalPattern: "none",
  },
];

export const GRADIENT_PRESETS: Array<{ label: string; value: string }> = [
  { label: "Year One Indigo", value: "linear-gradient(135deg, #1919B6 0%, #4748CF 50%, #8B5CF6 100%)" },
  { label: "Midnight Violet", value: "linear-gradient(135deg, #1E1B4B 0%, #4748CF 55%, #A78BFA 100%)" },
  { label: "Emerald Discipline", value: "linear-gradient(135deg, #1B3B21 0%, #4E7D32 55%, #84B862 100%)" },
  { label: "Winter Frost", value: "linear-gradient(135deg, #0F172A 0%, #3730A3 55%, #60A5FA 100%)" },
  { label: "Golden Milestone", value: "linear-gradient(135deg, #78350F 0%, #B45309 50%, #F59E0B 100%)" },
  { label: "Enkutatash Gold", value: "linear-gradient(135deg, #365314 0%, #A16207 52%, #EAB308 100%)" },
];
