import { z } from "zod";

export type ThemeMode = "dark" | "light" | "system";
export type PriorityLevel = "low" | "medium" | "high";
export type DateFormatPreference = "MMM d, yyyy" | "yyyy-MM-dd" | "dd/MM/yyyy" | "MM/dd/yyyy";
export type TimeFormatPreference = "12h" | "24h";
export type WeekStartDay = 0 | 1; // 0 = Sunday, 1 = Monday

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  onboardingCompleted: boolean;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  description?: string;
  icon?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ScoringConfig {
  mode: "percentage" | "weighted_points" | "activity_count";
  dailyActivityTarget: number;
  level1Threshold: number;
  level2Threshold: number;
  level3Threshold: number;
  level4Threshold: number;
}

export interface DashboardWidgetConfig {
  id:
    | "goals"
    | "today_activities"
    | "heatmap"
    | "weekly_performance"
    | "habits"
    | "achievements"
    | "milestones";
  label: string;
  enabled: boolean;
  order: number;
}

export interface NotificationPreferences {
  dailyReminder: boolean;
  dailyReminderTime: string;
  eveningJournal: boolean;
  eveningJournalTime: string;
  weeklyReview: boolean;
  // Granular Email preferences
  emailAccount?: boolean;
  emailHabitReminders?: boolean;
  emailChallengeReminders?: boolean;
  emailDailySummary?: boolean;
  emailWeeklySummary?: boolean;
  // Granular SMS preferences (requires explicit opt-in consent)
  smsEnabled?: boolean;
  smsPhone?: string;
  smsPhoneVerified?: boolean;
  smsSecurityOtp?: boolean;
  smsHabitReminders?: boolean;
  smsChallengeReminders?: boolean;
  // Channel & frequency
  preferredChannel?: "email" | "sms" | "both";
  reminderFrequency?: "daily" | "weekdays";
}

export interface NotificationDeliveryLog {
  id: string;
  channel: "email" | "sms";
  category:
    | "welcome"
    | "verification"
    | "password_reset"
    | "security"
    | "otp"
    | "habit_reminder"
    | "challenge_reminder"
    | "daily_summary"
    | "weekly_summary"
    | "milestone"
    | "test";
  status: "sent" | "failed" | "pending";
  recipientMasked: string;
  providerMessageId?: string;
  idempotencyKey?: string;
  errorSummary?: string;
  createdAt: string;
}

export interface UserSettings {
  id: string; // "default"
  theme: ThemeMode;
  timezone: string;
  dateFormat: DateFormatPreference;
  timeFormat?: TimeFormatPreference;
  locale?: string;
  weekStartDay: WeekStartDay;
  activeYear: number;
  tagline: string;
  customActivityTypes: string[];
  scoring: ScoringConfig;
  restDays: string[]; // YYYY-MM-DD intentionally scheduled rest days
  restWeekdays: number[]; // 0..6 recurring rest days (optional)
  notifications: NotificationPreferences;
  widgets: DashboardWidgetConfig[];
  createdAt: string;
  updatedAt: string;
}

// GOALS
export type GoalType =
  | "numeric"
  | "percentage"
  | "boolean"
  | "counter"
  | "financial"
  | "project"
  | "custom";

export type GoalStatus = "active" | "completed" | "paused" | "archived";

export interface GoalHistoryEntry {
  date: string; // YYYY-MM-DD
  value: number;
  note?: string;
}

export interface Goal {
  id: string;
  name: string;
  description: string;
  categoryId?: string;
  icon?: string;
  color?: string;
  type: GoalType;
  unit: string;
  startValue: number;
  targetValue: number;
  currentValue: number;
  startDate: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  priority: PriorityLevel;
  status: GoalStatus;
  notes?: string;
  sortOrder: number;
  history: GoalHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  goalId: string;
  title: string;
  description?: string;
  dueDate: string; // YYYY-MM-DD
  targetValue?: number;
  completed: boolean;
  completedAt?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ACTIVITIES & DAILY EXECUTION
export type ActivityStatus = "not_started" | "in_progress" | "completed" | "skipped";

export type RepeatFrequency = "none" | "daily" | "weekdays" | "weekly";

export interface Activity {
  id: string;
  title: string;
  description?: string;
  goalId?: string;
  categoryId?: string;
  activityType?: string;
  date: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm
  durationMinutes?: number;
  priority: PriorityLevel;
  weight: number;
  status: ActivityStatus;
  repeat: RepeatFrequency;
  sortOrder?: number;
  notes?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityTemplate {
  id: string;
  name: string;
  description?: string;
  items: Array<{
    title: string;
    goalId?: string;
    categoryId?: string;
    activityType?: string;
    scheduledTime?: string;
    durationMinutes?: number;
    priority: PriorityLevel;
    weight: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface DailyEntry {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  isRestDay: boolean;
  dailyTarget: number;
  completedCount: number;
  totalCount: number;
  skippedCount: number;
  score: number;
  completionPercent: number;
  intensityLevel: 0 | 1 | 2 | 3 | 4;
  priorities: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// HABITS
export type HabitFrequency = "daily" | "weekdays" | "weekly" | "custom_interval";

export interface Habit {
  id: string;
  name: string;
  description?: string;
  goalId?: string;
  categoryId?: string;
  color: string;
  frequency: HabitFrequency;
  weekdays?: number[]; // 0..6 when frequency === "weekdays"
  weeklyTarget?: number; // when frequency === "weekly"
  intervalDays?: number; // when frequency === "custom_interval"
  targetPerDay: number;
  unit?: string;
  reminderTime?: string; // HH:mm
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string; // `${habitId}_${date}`
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  value: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

// JOURNAL
export type JournalMood = "great" | "good" | "neutral" | "low" | "rough";

export interface JournalEntry {
  id: string; // YYYY-MM-DD or custom id for goal reflections
  date: string; // YYYY-MM-DD
  title?: string;
  goalId?: string;
  freeWriting: string;
  achievements: string;
  lessonsLearned: string;
  tomorrowPriorities: string;
  mood?: JournalMood;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

// NOTIFICATIONS
export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "milestone" | "reminder";
  read: boolean;
  href?: string;
  createdAt: string;
}

// CHALLENGES
export type ChallengeCategory =
  | "fitness"
  | "productivity"
  | "discipline"
  | "learning"
  | "mindfulness"
  | "custom";

export type ChallengeDifficulty =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "extreme";

export type ChallengeRequirementType =
  | "checkbox"
  | "numeric"
  | "duration"
  | "quantity"
  | "text"
  | "photo"
  | "note";

export type MissedDayPolicy =
  | "restart_day_1"
  | "continue"
  | "pause"
  | "limited_misses"
  | "custom";

export type ChallengeStatus = "active" | "paused" | "completed" | "archived";

export type ChallengeDayStatus =
  | "completed"
  | "in_progress"
  | "missed"
  | "rest"
  | "upcoming";

export interface ChallengeRequirement {
  id: string;
  title: string;
  description?: string;
  type: ChallengeRequirementType;
  target?: number;
  unit?: string;
  required: boolean;
}

export interface ChallengeMilestoneDef {
  day: number;
  title: string;
  description?: string;
}

export interface ChallengeTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  durationDays: number;
  category: ChallengeCategory;
  difficulty: ChallengeDifficulty;
  isBuiltIn: boolean;
  isOfficialRules?: boolean;
  adaptationLabel?: string;
  featured?: boolean;
  popular?: boolean;
  recommended?: boolean;
  objectives: string[];
  rules: string[];
  preparation: string[];
  safetyNote?: string;
  completionCriteria: string;
  missedDayPolicy: MissedDayPolicy;
  maxMissedDays?: number;
  customPolicyNote?: string;
  allowRestDays: boolean;
  restDaysPerWeek?: number;
  requirements: ChallengeRequirement[];
  milestones: ChallengeMilestoneDef[];
  visibility?: "private" | "public";
  createdAt?: string;
  updatedAt?: string;
}

export interface ChallengeAttempt {
  attemptNumber: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  completedDays: number;
  totalDays: number;
  reason: "missed_day" | "manual_restart" | "completed" | "archived";
  endedAt: string;
}

export interface UserChallenge {
  id: string;
  templateId: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: ChallengeCategory;
  difficulty: ChallengeDifficulty;
  durationDays: number;
  isOfficialRules?: boolean;
  adaptationLabel?: string;
  objectives: string[];
  rules: string[];
  safetyNote?: string;
  completionCriteria: string;
  missedDayPolicy: MissedDayPolicy;
  maxMissedDays?: number;
  customPolicyNote?: string;
  allowRestDays: boolean;
  restDaysPerWeek?: number;
  requirements: ChallengeRequirement[];
  milestones: ChallengeMilestoneDef[];
  /** Optional mapping of requirementId -> existing Habit ID (no duplicate habit creation). */
  habitLinks: Record<string, string>;
  startDate: string; // YYYY-MM-DD
  estimatedEndDate: string; // YYYY-MM-DD
  status: ChallengeStatus;
  attemptNumber: number;
  attempts: ChallengeAttempt[];
  remindersEnabled: boolean;
  reminderTime: string; // HH:mm
  notificationsEnabled: boolean;
  celebratedMilestones: number[];
  commitmentConfirmedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementCompletion {
  completed: boolean;
  value?: number;
  durationSeconds?: number;
  textValue?: string;
  photoUrl?: string;
  note?: string;
  completedAt?: string;
}

export interface ChallengeDailyLog {
  id: string; // `${challengeId}_a${attemptNumber}_${date}`
  challengeId: string;
  attemptNumber: number;
  date: string; // YYYY-MM-DD
  dayNumber: number;
  status: "in_progress" | "completed" | "missed" | "rest";
  completionPercent: number;
  entries: Record<string, RequirementCompletion>;
  dayNote?: string;
  createdAt: string;
  updatedAt: string;
}

// ZOD VALIDATORS
export const goalInputSchema = z.object({
  name: z.string().min(1, "Goal name is required").max(120),
  description: z.string().max(800).default(""),
  categoryId: z.string().optional(),
  type: z.enum([
    "numeric",
    "percentage",
    "boolean",
    "counter",
    "financial",
    "project",
    "custom",
  ]),
  unit: z.string().max(24).default(""),
  startValue: z.number().finite(),
  targetValue: z.number().finite(),
  currentValue: z.number().finite(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["active", "completed", "paused", "archived"]),
});
