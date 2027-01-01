export type AchievementCategory =
  | "challenges"
  | "habits"
  | "consistency"
  | "productivity"
  | "learning";

export type AchievementRarity = "common" | "rare" | "epic" | "legendary";

export type AchievementTheme = "indigo" | "violet" | "emerald" | "gold";

export type CardTemplateId =
  | "premium_gradient"
  | "minimal_dark"
  | "minimal_light"
  | "certificate"
  | "instagram_story"
  | "instagram_square"
  | "landscape"
  | "linkedin";

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  icon: string;
  rarity: AchievementRarity;
  theme: AchievementTheme;
  conditionSummary: string;
  targetValue: number;
  metricKey: keyof AchievementMetrics;
  defaultShareable: boolean;
  sortOrder: number;
}

export interface AchievementMetrics {
  challengesCompleted: number;
  maxChallengeDays: number;
  completed75Hard: number;
  habitsCreated: number;
  habitsCompletedTotal: number;
  longestHabitStreak: number;
  currentHabitStreak: number;
  totalActiveDays: number;
  currentActiveStreak: number;
  longestActiveStreak: number;
  perfectMonths: number;
  tasksCompleted: number;
  goalsCompleted: number;
  longestLearningStreak: number;
  currentLearningStreak: number;
  learningHours: number;
  challengeReqsCompleted: number;
}

export interface UserAchievement {
  id: string;
  achievementId: string;
  publicId: string;
  status: "verified" | "revoked";
  isPublic: boolean;
  context: Record<string, string | number | boolean | null>;
  unlockedAt: string;
  updatedAt: string;
}

export interface ChallengeCertificate {
  id: string;
  challengeId: string;
  attemptNumber: number;
  certificateCode: string;
  challengeName: string;
  challengeIcon: string;
  challengeColor: string;
  durationDays: number;
  completedDays: number;
  restDays: number;
  missedDays: number;
  startDate: string; // YYYY-MM-DD
  completionDate: string; // YYYY-MM-DD
  status: "verified" | "revoked";
  isPublic: boolean;
  issuedAt: string;
  updatedAt: string;
}

export interface PublicProfileSettings {
  userId?: string;
  username: string | null;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  enabled: boolean;
  showCompletedChallenges: boolean;
  showActiveChallenges: boolean;
  showContributionGraph: boolean;
  showStreaks: boolean;
  showAchievements: boolean;
  featuredAchievementIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AchievementPreferences {
  celebrationsEnabled: boolean;
  defaultShareable: boolean;
  defaultCardTemplate: CardTemplateId;
}

export interface ContributionDay {
  date: string; // YYYY-MM-DD
  tasksCompleted: number;
  habitsCompleted: number;
  challengeReqsCompleted: number;
  trackedEntries: number;
  totalScore: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface UnifiedContributionSummary {
  days: ContributionDay[];
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalTasksCompleted: number;
  totalHabitsCompleted: number;
  totalChallengeReqsCompleted: number;
  totalScore: number;
}

export const ACHIEVEMENT_CATEGORIES: Array<{
  id: "all" | AchievementCategory;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "challenges", label: "Challenges" },
  { id: "habits", label: "Habits" },
  { id: "consistency", label: "Consistency" },
  { id: "productivity", label: "Productivity" },
  { id: "learning", label: "Learning" },
];

export const RARITY_META: Record<
  AchievementRarity,
  { label: string; badgeClass: string; accent: string }
> = {
  common: {
    label: "Common",
    badgeClass: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
    accent: "#92929F",
  },
  rare: {
    label: "Rare",
    badgeClass: "bg-[#4748CF]/18 text-[#a5b4fc] border-[#4748CF]/40",
    accent: "#6366F1",
  },
  epic: {
    label: "Epic",
    badgeClass: "bg-[#8B5CF6]/18 text-[#d8b4fe] border-[#8B5CF6]/45",
    accent: "#8B5CF6",
  },
  legendary: {
    label: "Legendary",
    badgeClass: "bg-amber-500/18 text-amber-300 border-amber-400/45",
    accent: "#F59E0B",
  },
};

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // CHALLENGES
  {
    id: "chg_first",
    name: "Challenge Finisher",
    description: "Completed your first verified challenge from start to finish.",
    category: "challenges",
    icon: "trophy",
    rarity: "common",
    theme: "indigo",
    conditionSummary: "Complete 1 challenge",
    targetValue: 1,
    metricKey: "challengesCompleted",
    defaultShareable: true,
    sortOrder: 10,
  },
  {
    id: "chg_7d",
    name: "7-Day Sprint",
    description: "Completed a verified 7-day challenge.",
    category: "challenges",
    icon: "zap",
    rarity: "common",
    theme: "indigo",
    conditionSummary: "Complete a 7+ day challenge",
    targetValue: 7,
    metricKey: "maxChallengeDays",
    defaultShareable: true,
    sortOrder: 20,
  },
  {
    id: "chg_21d",
    name: "Habit Architect",
    description: "Completed a verified 21-day challenge.",
    category: "challenges",
    icon: "layers",
    rarity: "rare",
    theme: "violet",
    conditionSummary: "Complete a 21+ day challenge",
    targetValue: 21,
    metricKey: "maxChallengeDays",
    defaultShareable: true,
    sortOrder: 30,
  },
  {
    id: "chg_30d",
    name: "30-Day Committed",
    description: "Completed a verified 30-day challenge.",
    category: "challenges",
    icon: "award",
    rarity: "rare",
    theme: "violet",
    conditionSummary: "Complete a 30+ day challenge",
    targetValue: 30,
    metricKey: "maxChallengeDays",
    defaultShareable: true,
    sortOrder: 40,
  },
  {
    id: "chg_75_hard",
    name: "75 Hard Legend",
    description: "Conquered the strict 75 Hard challenge with zero missed days.",
    category: "challenges",
    icon: "shield",
    rarity: "legendary",
    theme: "gold",
    conditionSummary: "Complete 75 Hard strictly",
    targetValue: 1,
    metricKey: "completed75Hard",
    defaultShareable: true,
    sortOrder: 50,
  },
  {
    id: "chg_100d",
    name: "Centurion Challenger",
    description: "Completed a verified 100-day challenge.",
    category: "challenges",
    icon: "crown",
    rarity: "legendary",
    theme: "gold",
    conditionSummary: "Complete a 100+ day challenge",
    targetValue: 100,
    metricKey: "maxChallengeDays",
    defaultShareable: true,
    sortOrder: 60,
  },
  {
    id: "chg_multi",
    name: "Serial Finisher",
    description: "Completed 3 or more verified challenges.",
    category: "challenges",
    icon: "medal",
    rarity: "epic",
    theme: "emerald",
    conditionSummary: "Complete 3 challenges",
    targetValue: 3,
    metricKey: "challengesCompleted",
    defaultShareable: true,
    sortOrder: 70,
  },

  // HABITS
  {
    id: "hab_first_created",
    name: "First Ritual",
    description: "Created your very first habit to track.",
    category: "habits",
    icon: "sparkles",
    rarity: "common",
    theme: "emerald",
    conditionSummary: "Create 1 habit",
    targetValue: 1,
    metricKey: "habitsCreated",
    defaultShareable: false,
    sortOrder: 110,
  },
  {
    id: "hab_first_done",
    name: "Day One Check-In",
    description: "Completed your first habit check-in.",
    category: "habits",
    icon: "check-circle",
    rarity: "common",
    theme: "emerald",
    conditionSummary: "Complete 1 habit check-in",
    targetValue: 1,
    metricKey: "habitsCompletedTotal",
    defaultShareable: false,
    sortOrder: 120,
  },
  {
    id: "hab_streak_7",
    name: "7-Day Spark",
    description: "Maintained a 7-day habit streak.",
    category: "habits",
    icon: "flame",
    rarity: "common",
    theme: "emerald",
    conditionSummary: "Reach a 7-day habit streak",
    targetValue: 7,
    metricKey: "longestHabitStreak",
    defaultShareable: true,
    sortOrder: 130,
  },
  {
    id: "hab_streak_14",
    name: "Two-Week Momentum",
    description: "Maintained a 14-day habit streak.",
    category: "habits",
    icon: "flame",
    rarity: "common",
    theme: "indigo",
    conditionSummary: "Reach a 14-day habit streak",
    targetValue: 14,
    metricKey: "longestHabitStreak",
    defaultShareable: true,
    sortOrder: 140,
  },
  {
    id: "hab_streak_30",
    name: "30-Day Discipline",
    description: "Maintained a 30-day habit streak.",
    category: "habits",
    icon: "flame",
    rarity: "rare",
    theme: "violet",
    conditionSummary: "Reach a 30-day habit streak",
    targetValue: 30,
    metricKey: "longestHabitStreak",
    defaultShareable: true,
    sortOrder: 150,
  },
  {
    id: "hab_streak_60",
    name: "60-Day Ironclad",
    description: "Maintained a 60-day habit streak.",
    category: "habits",
    icon: "shield",
    rarity: "epic",
    theme: "violet",
    conditionSummary: "Reach a 60-day habit streak",
    targetValue: 60,
    metricKey: "longestHabitStreak",
    defaultShareable: true,
    sortOrder: 160,
  },
  {
    id: "hab_streak_100",
    name: "100-Day Unstoppable",
    description: "Maintained a 100-day habit streak.",
    category: "habits",
    icon: "crown",
    rarity: "epic",
    theme: "gold",
    conditionSummary: "Reach a 100-day habit streak",
    targetValue: 100,
    metricKey: "longestHabitStreak",
    defaultShareable: true,
    sortOrder: 170,
  },
  {
    id: "hab_streak_365",
    name: "Full Year Mastery",
    description: "Maintained a 365-day habit streak.",
    category: "habits",
    icon: "crown",
    rarity: "legendary",
    theme: "gold",
    conditionSummary: "Reach a 365-day habit streak",
    targetValue: 365,
    metricKey: "longestHabitStreak",
    defaultShareable: true,
    sortOrder: 180,
  },

  // CONSISTENCY
  {
    id: "con_week_tracked",
    name: "First Week Logged",
    description: "Recorded activity across 7 total days.",
    category: "consistency",
    icon: "calendar",
    rarity: "common",
    theme: "indigo",
    conditionSummary: "Track 7 active days",
    targetValue: 7,
    metricKey: "totalActiveDays",
    defaultShareable: false,
    sortOrder: 210,
  },
  {
    id: "con_days_30",
    name: "Month of Action",
    description: "Recorded activity across 30 total days.",
    category: "consistency",
    icon: "calendar-check",
    rarity: "rare",
    theme: "indigo",
    conditionSummary: "Track 30 active days",
    targetValue: 30,
    metricKey: "totalActiveDays",
    defaultShareable: true,
    sortOrder: 220,
  },
  {
    id: "con_days_100",
    name: "100 Days Showing Up",
    description: "Recorded activity across 100 total days.",
    category: "consistency",
    icon: "calendar-check",
    rarity: "epic",
    theme: "violet",
    conditionSummary: "Track 100 active days",
    targetValue: 100,
    metricKey: "totalActiveDays",
    defaultShareable: true,
    sortOrder: 230,
  },
  {
    id: "con_days_365",
    name: "Year One Complete",
    description: "Recorded activity across 365 total days.",
    category: "consistency",
    icon: "star",
    rarity: "legendary",
    theme: "gold",
    conditionSummary: "Track 365 active days",
    targetValue: 365,
    metricKey: "totalActiveDays",
    defaultShareable: true,
    sortOrder: 240,
  },
  {
    id: "con_perfect_week",
    name: "Perfect Week",
    description: "Recorded meaningful execution 7 consecutive days.",
    category: "consistency",
    icon: "check-square",
    rarity: "rare",
    theme: "emerald",
    conditionSummary: "7 consecutive active days",
    targetValue: 7,
    metricKey: "longestActiveStreak",
    defaultShareable: true,
    sortOrder: 250,
  },
  {
    id: "con_perfect_month",
    name: "Perfect Month",
    description: "Stayed active every single day of a calendar month.",
    category: "consistency",
    icon: "award",
    rarity: "epic",
    theme: "gold",
    conditionSummary: "Complete a full active month",
    targetValue: 1,
    metricKey: "perfectMonths",
    defaultShareable: true,
    sortOrder: 260,
  },

  // PRODUCTIVITY
  {
    id: "prod_tasks_100",
    name: "Century Executor",
    description: "Completed 100 tracked tasks.",
    category: "productivity",
    icon: "check-square",
    rarity: "rare",
    theme: "indigo",
    conditionSummary: "Complete 100 tasks",
    targetValue: 100,
    metricKey: "tasksCompleted",
    defaultShareable: true,
    sortOrder: 310,
  },
  {
    id: "prod_tasks_500",
    name: "Relentless Builder",
    description: "Completed 500 tracked tasks.",
    category: "productivity",
    icon: "zap",
    rarity: "epic",
    theme: "violet",
    conditionSummary: "Complete 500 tasks",
    targetValue: 500,
    metricKey: "tasksCompleted",
    defaultShareable: true,
    sortOrder: 320,
  },
  {
    id: "prod_tasks_1000",
    name: "1,000 Club",
    description: "Completed 1,000 tracked tasks.",
    category: "productivity",
    icon: "crown",
    rarity: "legendary",
    theme: "gold",
    conditionSummary: "Complete 1,000 tasks",
    targetValue: 1000,
    metricKey: "tasksCompleted",
    defaultShareable: true,
    sortOrder: 330,
  },
  {
    id: "prod_goal_1",
    name: "First Goal Achieved",
    description: "Completed your first personal goal.",
    category: "productivity",
    icon: "target",
    rarity: "common",
    theme: "emerald",
    conditionSummary: "Complete 1 goal",
    targetValue: 1,
    metricKey: "goalsCompleted",
    defaultShareable: true,
    sortOrder: 340,
  },
  {
    id: "prod_goal_10",
    name: "Goal Crusher",
    description: "Completed 10 personal goals.",
    category: "productivity",
    icon: "target",
    rarity: "epic",
    theme: "gold",
    conditionSummary: "Complete 10 goals",
    targetValue: 10,
    metricKey: "goalsCompleted",
    defaultShareable: true,
    sortOrder: 350,
  },

  // LEARNING
  {
    id: "lrn_streak_7",
    name: "Curious Mind",
    description: "Built a 7-day learning streak.",
    category: "learning",
    icon: "book-open",
    rarity: "common",
    theme: "indigo",
    conditionSummary: "7-day learning streak",
    targetValue: 7,
    metricKey: "longestLearningStreak",
    defaultShareable: true,
    sortOrder: 410,
  },
  {
    id: "lrn_streak_30",
    name: "Deep Learner",
    description: "Built a 30-day learning streak.",
    category: "learning",
    icon: "book-open",
    rarity: "epic",
    theme: "violet",
    conditionSummary: "30-day learning streak",
    targetValue: 30,
    metricKey: "longestLearningStreak",
    defaultShareable: true,
    sortOrder: 420,
  },
  {
    id: "lrn_hours_100",
    name: "100-Hour Scholar",
    description: "Logged 100 hours of focused learning.",
    category: "learning",
    icon: "graduation-cap",
    rarity: "legendary",
    theme: "gold",
    conditionSummary: "Log 100 learning hours",
    targetValue: 100,
    metricKey: "learningHours",
    defaultShareable: true,
    sortOrder: 430,
  },
];

export const ACHIEVEMENT_DEFINITION_MAP = new Map(
  ACHIEVEMENT_DEFINITIONS.map((d) => [d.id, d])
);

export const DEFAULT_ACHIEVEMENT_PREFERENCES: AchievementPreferences = {
  celebrationsEnabled: true,
  defaultShareable: false,
  defaultCardTemplate: "premium_gradient",
};

export const DEFAULT_PUBLIC_PROFILE: PublicProfileSettings = {
  username: null,
  displayName: "",
  bio: "",
  avatarUrl: null,
  enabled: false,
  showCompletedChallenges: true,
  showActiveChallenges: false,
  showContributionGraph: true,
  showStreaks: true,
  showAchievements: true,
  featuredAchievementIds: [],
};

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9_-]{2,29}$/;

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 30);
}
