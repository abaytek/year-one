import type {
  Activity,
  Category,
  ChallengeDailyLog,
  DailyEntry,
  Goal,
  Habit,
  HabitLog,
  UserChallenge,
} from "@/lib/types";
import { addDaysToKey, clamp } from "@/lib/utils";
import { computeHabitStats } from "@/lib/services/habits.service";
import {
  isRequirementComplete,
} from "@/lib/services/challenges.service";
import {
  ACHIEVEMENT_DEFINITIONS,
  type AchievementDefinition,
  type AchievementMetrics,
  type ContributionDay,
  type UnifiedContributionSummary,
} from "./definitions";

/**
 * Transparent scoring algorithm for unified contribution heatmap:
 *   score = tasksCompleted * 1.0 + habitsCompleted * 1.0 + challengeReqsCompleted * 1.5
 * Intensity levels:
 *   0: 0 pts (no recorded activity)
 *   1: 0.1–2 pts (light activity)
 *   2: 2.1–5 pts (moderate activity)
 *   3: 5.1–8 pts (strong activity)
 *   4: >8 pts (high activity)
 */
export function computeContributionLevel(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score <= 0) return 0;
  if (score <= 2) return 1;
  if (score <= 5) return 2;
  if (score <= 8) return 3;
  return 4;
}

export function computeDateStreaks(
  activeDateSet: Set<string>,
  todayKey: string
): { current: number; longest: number } {
  if (activeDateSet.size === 0) return { current: 0, longest: 0 };

  const sorted = Array.from(activeDateSet).sort();
  let longest = 0;
  let run = 0;
  let prev = "";

  for (const d of sorted) {
    if (prev && addDaysToKey(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }

  let current = 0;
  let cursor = activeDateSet.has(todayKey)
    ? todayKey
    : addDaysToKey(todayKey, -1);

  while (activeDateSet.has(cursor)) {
    current += 1;
    cursor = addDaysToKey(cursor, -1);
  }

  return { current, longest };
}

export type ContributionFilter = "all" | "habits" | "challenges" | "tasks";

export function buildUnifiedContributionSummary(params: {
  activities: Activity[];
  habitLogs: HabitLog[];
  challengeLogs: ChallengeDailyLog[];
  dailyEntries?: DailyEntry[];
  challenges?: UserChallenge[];
  startDate: string;
  endDate: string;
  todayKey: string;
  filter?: ContributionFilter;
}): UnifiedContributionSummary {
  const {
    activities,
    habitLogs,
    challengeLogs,
    dailyEntries = [],
    challenges = [],
    startDate,
    endDate,
    todayKey,
    filter = "all",
  } = params;

  const challengeReqMap = new Map(challenges.map((c) => [c.id, c.requirements]));

  const tasksByDate = new Map<string, number>();
  const habitsByDate = new Map<string, number>();
  const chReqsByDate = new Map<string, number>();
  const entriesByDate = new Map<string, number>();

  for (const a of activities) {
    if (a.status !== "completed" || a.date < startDate || a.date > endDate) continue;
    tasksByDate.set(a.date, (tasksByDate.get(a.date) ?? 0) + 1);
  }

  for (const l of habitLogs) {
    if (!l.completed || l.date < startDate || l.date > endDate) continue;
    habitsByDate.set(l.date, (habitsByDate.get(l.date) ?? 0) + 1);
  }

  for (const cl of challengeLogs) {
    if (cl.date < startDate || cl.date > endDate) continue;
    const reqDefs = challengeReqMap.get(cl.challengeId) ?? [];
    let count = 0;
    if (reqDefs.length > 0) {
      for (const req of reqDefs) {
        if (isRequirementComplete(req, cl.entries[req.id])) count += 1;
      }
    } else {
      count = Object.values(cl.entries).filter((e) => e?.completed).length;
    }
    if (count > 0) {
      chReqsByDate.set(cl.date, (chReqsByDate.get(cl.date) ?? 0) + count);
    }
  }

  for (const de of dailyEntries) {
    if (de.date < startDate || de.date > endDate) continue;
    if (de.completedCount > 0 || de.notes?.trim()) {
      entriesByDate.set(de.date, (entriesByDate.get(de.date) ?? 0) + 1);
    }
  }

  const days: ContributionDay[] = [];
  const activeDates = new Set<string>();
  let totalTasksCompleted = 0;
  let totalHabitsCompleted = 0;
  let totalChallengeReqsCompleted = 0;
  let totalScore = 0;

  let cursor = startDate;
  let safety = 0;
  while (cursor <= endDate && safety < 1200) {
    const tasksCompleted =
      filter === "all" || filter === "tasks" ? tasksByDate.get(cursor) ?? 0 : 0;
    const habitsCompleted =
      filter === "all" || filter === "habits" ? habitsByDate.get(cursor) ?? 0 : 0;
    const challengeReqsCompleted =
      filter === "all" || filter === "challenges"
        ? chReqsByDate.get(cursor) ?? 0
        : 0;
    const trackedEntries = filter === "all" ? entriesByDate.get(cursor) ?? 0 : 0;

    const score =
      Math.round(
        (tasksCompleted * 1 + habitsCompleted * 1 + challengeReqsCompleted * 1.5) * 10
      ) / 10;

    const level = computeContributionLevel(score);
    if (score > 0) {
      activeDates.add(cursor);
    }

    totalTasksCompleted += tasksCompleted;
    totalHabitsCompleted += habitsCompleted;
    totalChallengeReqsCompleted += challengeReqsCompleted;
    totalScore = Math.round((totalScore + score) * 10) / 10;

    days.push({
      date: cursor,
      tasksCompleted,
      habitsCompleted,
      challengeReqsCompleted,
      trackedEntries,
      totalScore: score,
      level,
    });

    cursor = addDaysToKey(cursor, 1);
    safety += 1;
  }

  const streaks = computeDateStreaks(activeDates, todayKey);
  return {
    days,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    totalActiveDays: activeDates.size,
    totalTasksCompleted,
    totalHabitsCompleted,
    totalChallengeReqsCompleted,
    totalScore,
  };
}

export interface CertificateEligibility {
  eligible: boolean;
  completedDays: number;
  restDays: number;
  missedDays: number;
  requiredDays: number;
  completionDate: string;
  reason: string;
}

/**
 * STRICT Challenge Certificate Eligibility Verification.
 * Never issues a certificate merely because `challenge.status === 'completed'`
 * was toggled manually — verifies actual daily completion logs against the
 * challenge's duration and missed-day policy.
 */
export function evaluateChallengeCertificateEligibility(
  challenge: UserChallenge,
  logs: ChallengeDailyLog[],
  todayKey: string
): CertificateEligibility {
  const attemptLogs = logs.filter(
    (l) =>
      l.challengeId === challenge.id &&
      l.attemptNumber === challenge.attemptNumber
  );
  const logByDate = new Map(attemptLogs.map((l) => [l.date, l]));

  let completedDays = 0;
  let restDays = 0;
  let missedDays = 0;
  let lastCompletedDate = challenge.startDate;

  for (let i = 0; i < challenge.durationDays; i++) {
    const date = addDaysToKey(challenge.startDate, i);
    const log = logByDate.get(date);

    if (log?.status === "rest" && challenge.allowRestDays) {
      restDays += 1;
      continue;
    }

    if (log) {
      const reqs = challenge.requirements;
      const requiredReqs = reqs.filter((r) => r.required);
      const pool = requiredReqs.length > 0 ? requiredReqs : reqs;
      const actuallyComplete =
        log.status === "completed" &&
        (pool.length === 0 ||
          pool.every((r) => isRequirementComplete(r, log.entries[r.id])));

      if (actuallyComplete) {
        completedDays += 1;
        if (date > lastCompletedDate) lastCompletedDate = date;
        continue;
      }
    }

    if (date <= todayKey) {
      missedDays += 1;
    }
  }

  const maxAllowedMisses =
    challenge.missedDayPolicy === "limited_misses"
      ? Math.max(0, challenge.maxMissedDays ?? 0)
      : challenge.missedDayPolicy === "continue"
        ? Math.floor(challenge.durationDays * 0.1) // must complete >=90% on flexible continue policy
        : 0;

  const countableDays = Math.max(challenge.durationDays - restDays, 1);
  const requiredCompleted = Math.max(countableDays - maxAllowedMisses, 1);

  if (completedDays < requiredCompleted) {
    return {
      eligible: false,
      completedDays,
      restDays,
      missedDays,
      requiredDays: requiredCompleted,
      completionDate: lastCompletedDate,
      reason: `Complete ${requiredCompleted - completedDays} more verified ${
        requiredCompleted - completedDays === 1 ? "day" : "days"
      } to earn this certificate (${completedDays}/${countableDays} verified).`,
    };
  }

  if (
    (challenge.missedDayPolicy === "restart_day_1" ||
      challenge.missedDayPolicy === "pause") &&
    missedDays > 0
  ) {
    return {
      eligible: false,
      completedDays,
      restDays,
      missedDays,
      requiredDays: countableDays,
      completionDate: lastCompletedDate,
      reason: `This strict challenge requires zero missed days (${missedDays} missed).`,
    };
  }

  return {
    eligible: true,
    completedDays,
    restDays,
    missedDays,
    requiredDays: requiredCompleted,
    completionDate: lastCompletedDate,
    reason: "All challenge completion requirements verified!",
  };
}

const LEARNING_KEYWORD_RE =
  /\b(learn|learning|study|studying|read|reading|book|course|tutorial|lesson|practice|coding|code|program|language|class|lecture|research)\b/i;

function isLearningItem(title: string, categoryName?: string, tags?: string): boolean {
  return (
    LEARNING_KEYWORD_RE.test(title) ||
    (categoryName ? LEARNING_KEYWORD_RE.test(categoryName) : false) ||
    (tags ? LEARNING_KEYWORD_RE.test(tags) : false)
  );
}

function countPerfectMonths(activeDates: Set<string>): number {
  const byMonth = new Map<string, Set<string>>();
  for (const d of activeDates) {
    const ym = d.slice(0, 7);
    const set = byMonth.get(ym) ?? new Set<string>();
    set.add(d);
    byMonth.set(ym, set);
  }
  let perfect = 0;
  for (const [ym, set] of byMonth) {
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(5, 7));
    const daysInMonth = new Date(y, m, 0).getDate();
    if (set.size >= daysInMonth) perfect += 1;
  }
  return perfect;
}

export function computeAchievementMetrics(params: {
  categories: Category[];
  goals: Goal[];
  activities: Activity[];
  habits: Habit[];
  habitLogs: HabitLog[];
  challenges: UserChallenge[];
  challengeLogs: ChallengeDailyLog[];
  todayKey: string;
}): {
  metrics: AchievementMetrics;
  verifiedCompletedChallenges: Array<{
    challenge: UserChallenge;
    eligibility: CertificateEligibility;
  }>;
} {
  const {
    categories,
    goals,
    activities,
    habits,
    habitLogs,
    challenges,
    challengeLogs,
    todayKey,
  } = params;

  const catNameById = new Map(categories.map((c) => [c.id, c.name]));

  // Verified completed challenges (strict rule check!)
  const verifiedCompletedChallenges: Array<{
    challenge: UserChallenge;
    eligibility: CertificateEligibility;
  }> = [];
  let maxChallengeDays = 0;
  let completed75Hard = 0;

  for (const ch of challenges) {
    const elig = evaluateChallengeCertificateEligibility(ch, challengeLogs, todayKey);
    if (elig.eligible) {
      verifiedCompletedChallenges.push({ challenge: ch, eligibility: elig });
      if (ch.durationDays > maxChallengeDays) maxChallengeDays = ch.durationDays;
      if (
        /75\s*hard/i.test(ch.name) &&
        ch.durationDays >= 75 &&
        elig.missedDays === 0
      ) {
        completed75Hard = 1;
      }
    }
  }

  // Habits stats
  let longestHabitStreak = 0;
  let currentHabitStreak = 0;
  for (const h of habits) {
    const st = computeHabitStats(h, habitLogs, todayKey);
    if (st.longestStreak > longestHabitStreak) longestHabitStreak = st.longestStreak;
    if (st.currentStreak > currentHabitStreak) currentHabitStreak = st.currentStreak;
  }
  const habitsCompletedTotal = habitLogs.filter((l) => l.completed).length;

  // Tasks & Goals
  const tasksCompleted = activities.filter((a) => a.status === "completed").length;
  const goalsCompleted = goals.filter((g) => g.status === "completed").length;

  // Challenge requirements completed across all logs
  const chReqMap = new Map(challenges.map((c) => [c.id, c.requirements]));
  let challengeReqsCompleted = 0;
  const activeDates = new Set<string>();
  const learningDates = new Set<string>();
  let learningMinutes = 0;

  for (const a of activities) {
    if (a.status !== "completed") continue;
    activeDates.add(a.date);
    const catName = a.categoryId ? catNameById.get(a.categoryId) : undefined;
    if (isLearningItem(a.title, catName, a.activityType)) {
      learningDates.add(a.date);
      learningMinutes += a.durationMinutes && a.durationMinutes > 0 ? a.durationMinutes : 30;
    }
  }

  const habitMap = new Map(habits.map((h) => [h.id, h]));
  for (const l of habitLogs) {
    if (!l.completed) continue;
    activeDates.add(l.date);
    const h = habitMap.get(l.habitId);
    if (h) {
      const catName = h.categoryId ? catNameById.get(h.categoryId) : undefined;
      if (isLearningItem(h.name, catName, h.description)) {
        learningDates.add(l.date);
        learningMinutes += h.unit?.toLowerCase().includes("min")
          ? Math.max(l.value || 0, 15)
          : 20;
      }
    }
  }

  for (const cl of challengeLogs) {
    const reqDefs = chReqMap.get(cl.challengeId) ?? [];
    const ch = challenges.find((c) => c.id === cl.challengeId);
    let dayCount = 0;
    for (const req of reqDefs) {
      const entry = cl.entries[req.id];
      if (!isRequirementComplete(req, entry)) continue;
      dayCount += 1;
      if (isLearningItem(req.title, ch?.category, ch?.name)) {
        learningDates.add(cl.date);
        if (entry?.durationSeconds && entry.durationSeconds > 0) {
          learningMinutes += entry.durationSeconds / 60;
        } else if (req.type === "duration" && req.target) {
          learningMinutes += req.target;
        } else {
          learningMinutes += 20;
        }
      }
    }
    if (dayCount > 0) {
      challengeReqsCompleted += dayCount;
      activeDates.add(cl.date);
    }
  }

  const activeStreaks = computeDateStreaks(activeDates, todayKey);
  const learningStreaks = computeDateStreaks(learningDates, todayKey);
  const perfectMonths = countPerfectMonths(activeDates);

  return {
    metrics: {
      challengesCompleted: verifiedCompletedChallenges.length,
      maxChallengeDays,
      completed75Hard,
      habitsCreated: habits.length,
      habitsCompletedTotal,
      longestHabitStreak,
      currentHabitStreak,
      totalActiveDays: activeDates.size,
      currentActiveStreak: activeStreaks.current,
      longestActiveStreak: activeStreaks.longest,
      perfectMonths,
      tasksCompleted,
      goalsCompleted,
      longestLearningStreak: learningStreaks.longest,
      currentLearningStreak: learningStreaks.current,
      learningHours: Math.round((learningMinutes / 60) * 10) / 10,
      challengeReqsCompleted,
    },
    verifiedCompletedChallenges,
  };
}

export function evaluateAchievementProgress(
  def: AchievementDefinition,
  metrics: AchievementMetrics
): { current: number; target: number; percent: number; satisfied: boolean } {
  const current = Number(metrics[def.metricKey] ?? 0);
  const target = Math.max(def.targetValue, 1);
  return {
    current,
    target,
    percent: clamp(Math.round((current / target) * 100), 0, 100),
    satisfied: current >= target,
  };
}

export function getNewlyUnlockableDefinitions(
  metrics: AchievementMetrics,
  alreadyUnlockedIds: Set<string>
): AchievementDefinition[] {
  return ACHIEVEMENT_DEFINITIONS.filter(
    (def) =>
      !alreadyUnlockedIds.has(def.id) &&
      evaluateAchievementProgress(def, metrics).satisfied
  );
}
