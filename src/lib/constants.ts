import type {
  DashboardWidgetConfig,
  GoalType,
  PriorityLevel,
  UserSettings,
} from "./types";

export const SETTINGS_DOC_ID = "default";

export const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: "goals", label: "Active Goals", enabled: true, order: 1 },
  { id: "today_activities", label: "Today's Activities", enabled: true, order: 2 },
  { id: "heatmap", label: "Consistency Heatmap", enabled: true, order: 3 },
  { id: "weekly_performance", label: "Weekly Performance", enabled: true, order: 4 },
  { id: "habits", label: "Daily Habits", enabled: true, order: 5 },
  { id: "achievements", label: "Recent Achievements", enabled: true, order: 6 },
  { id: "milestones", label: "Upcoming Milestones", enabled: true, order: 7 },
];

export const DEFAULT_ACTIVITY_TYPES: string[] = [
  "Focus Work",
  "Practice",
  "Review",
  "Planning",
  "Learning",
  "Check-in",
];

export function createDefaultUserSettings(timezone: string = "UTC"): UserSettings {
  const now = new Date().toISOString();
  const currentYear = new Date().getFullYear();
  return {
    id: SETTINGS_DOC_ID,
    theme: "dark",
    timezone,
    dateFormat: "MMM d, yyyy",
    timeFormat: "12h",
    locale: "en-US",
    weekStartDay: 1,
    activeYear: currentYear >= 2026 ? currentYear : 2027,
    tagline: "Small daily execution compounds into lasting results.",
    customActivityTypes: DEFAULT_ACTIVITY_TYPES,
    scoring: {
      mode: "percentage",
      dailyActivityTarget: 5,
      level1Threshold: 20,
      level2Threshold: 45,
      level3Threshold: 75,
      level4Threshold: 95,
    },
    restDays: [],
    restWeekdays: [],
    notifications: {
      dailyReminder: true,
      dailyReminderTime: "08:00",
      eveningJournal: true,
      eveningJournalTime: "21:00",
      weeklyReview: true,
      emailAccount: true,
      emailHabitReminders: true,
      emailChallengeReminders: true,
      emailDailySummary: false,
      emailWeeklySummary: true,
      smsEnabled: false,
      smsPhone: "",
      smsPhoneVerified: false,
      smsSecurityOtp: true,
      smsHabitReminders: false,
      smsChallengeReminders: false,
      preferredChannel: "email",
      reminderFrequency: "daily",
    },
    widgets: DEFAULT_WIDGETS,
    createdAt: now,
    updatedAt: now,
  };
}

export const GOAL_TYPE_META: Record<
  GoalType,
  { label: string; description: string; defaultUnit: string }
> = {
  numeric: {
    label: "Numeric",
    description: "Track progress toward a specific number.",
    defaultUnit: "units",
  },
  percentage: {
    label: "Percentage",
    description: "Measure completion from 0% to 100%.",
    defaultUnit: "%",
  },
  boolean: {
    label: "Binary",
    description: "Simple done or not yet completed.",
    defaultUnit: "",
  },
  counter: {
    label: "Counter",
    description: "Increment counts as you complete repetitions.",
    defaultUnit: "times",
  },
  financial: {
    label: "Financial",
    description: "Track savings, revenue, debt, or budget targets.",
    defaultUnit: "USD",
  },
  project: {
    label: "Project-based",
    description: "Driven automatically by completed milestones.",
    defaultUnit: "milestones",
  },
  custom: {
    label: "Custom",
    description: "Define your own start, target, and unit.",
    defaultUnit: "",
  },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; color: string; badge: "secondary" | "warning" | "danger" }
> = {
  low: { label: "Low", color: "#71717A", badge: "secondary" },
  medium: { label: "Medium", color: "#F59E0B", badge: "warning" },
  high: { label: "High", color: "#EF4444", badge: "danger" },
};

export const ACTIVITY_STATUS_META = {
  not_started: { label: "Not started", color: "#71717A" },
  in_progress: { label: "In progress", color: "#F59E0B" },
  completed: { label: "Completed", color: "#35B879" },
  skipped: { label: "Skipped", color: "#52525B" },
} as const;

export const HEATMAP_LABELS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "No activity",
  1: "Low activity",
  2: "Moderate activity",
  3: "High activity",
  4: "Excellent activity",
};

export const PALETTE_SWATCHES = [
  "#7775F5",
  "#35B879",
  "#3B82F6",
  "#F59E0B",
  "#EC4899",
  "#06B6D4",
  "#EF4444",
  "#A855F7",
];

export const COMMON_TIMEZONES = [
  "UTC",
  "Africa/Addis_Ababa",
  "Africa/Nairobi",
  "Africa/Lagos",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Stockholm",
  "Europe/Istanbul",
  "America/New_York",
  "America/Toronto",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Sao_Paulo",
  "America/Mexico_City",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland",
];

export const COMMON_LOCALES = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "fr-FR", label: "Français" },
  { value: "de-DE", label: "Deutsch" },
  { value: "es-ES", label: "Español" },
  { value: "am-ET", label: "አማርኛ (Ethiopia)" },
];
