import type {
  DashboardWidgetConfig,
  GoalType,
  PriorityLevel,
  UserSettings,
} from "./types";

export const SETTINGS_DOC_ID = "default";

export const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: "goals", label: "Active Goals", enabled: true, order: 1 },
  { id: "today_activities", label: "Today's Tasks", enabled: true, order: 2 },
  { id: "heatmap", label: "Your Year at a Glance", enabled: true, order: 3 },
  { id: "weekly_performance", label: "Last 7 Days", enabled: true, order: 4 },
  { id: "habits", label: "Today's Habits", enabled: true, order: 5 },
  { id: "achievements", label: "Recent Wins", enabled: true, order: 6 },
  { id: "milestones", label: "Upcoming Steps", enabled: true, order: 7 },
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
    label: "Number Target",
    description: "Count up toward a clear number.",
    defaultUnit: "units",
  },
  percentage: {
    label: "Percentage",
    description: "Track from 0% to 100% done.",
    defaultUnit: "%",
  },
  boolean: {
    label: "Yes / No",
    description: "Simple done or not done yet.",
    defaultUnit: "",
  },
  counter: {
    label: "Count",
    description: "Add 1 each time you make progress.",
    defaultUnit: "times",
  },
  financial: {
    label: "Money / Savings",
    description: "Track savings, income, or spending goals.",
    defaultUnit: "USD",
  },
  project: {
    label: "Checklist",
    description: "Moves forward as you finish steps.",
    defaultUnit: "steps",
  },
  custom: {
    label: "Custom",
    description: "Pick your own start, goal, and unit.",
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
  not_started: { label: "To Do", color: "#71717A" },
  in_progress: { label: "In Progress", color: "#F59E0B" },
  completed: { label: "Done", color: "#35B879" },
  skipped: { label: "Skipped", color: "#52525B" },
} as const;

export const HEATMAP_LABELS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "No activity",
  1: "Light day",
  2: "Steady day",
  3: "Strong day",
  4: "Best day",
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
