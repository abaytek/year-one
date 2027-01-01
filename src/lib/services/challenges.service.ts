import { requireSupabase } from "@/lib/supabase/client";
import {
  fromChallengeLogRow,
  fromChallengeTemplateRow,
  fromUserChallengeRow,
  toChallengeLogRow,
  toChallengeTemplateRow,
  toUserChallengeRow,
} from "@/lib/supabase/mappers";
import type {
  ChallengeDailyLog,
  ChallengeDayStatus,
  ChallengeRequirement,
  ChallengeTemplate,
  HabitLog,
  RequirementCompletion,
  UserChallenge,
} from "@/lib/types";
import { addDaysToKey, clamp, generateId, parseDateKey } from "@/lib/utils";
import { toggleHabitLog } from "./habits.service";

export function challengeLogId(
  challengeId: string,
  attemptNumber: number,
  date: string
): string {
  return `${challengeId}_a${attemptNumber}_${date}`;
}

export function diffCalendarDays(startDate: string, endDate: string): number {
  const s = parseDateKey(startDate).getTime();
  const e = parseDateKey(endDate).getTime();
  return Math.floor((e - s) / 86_400_000);
}

export function getChallengeDayNumber(startDate: string, dateKey: string): number {
  return diffCalendarDays(startDate, dateKey) + 1;
}

export function isRequirementComplete(
  req: ChallengeRequirement,
  entry?: RequirementCompletion
): boolean {
  if (!entry) return false;
  if (req.type === "checkbox") return Boolean(entry.completed);
  if (req.type === "numeric" || req.type === "quantity") {
    if (req.target && req.target > 0) {
      return (entry.value ?? 0) >= req.target || Boolean(entry.completed);
    }
    return Boolean(entry.completed) || (entry.value ?? 0) > 0;
  }
  if (req.type === "duration") {
    const targetSec = (req.target ?? 0) * 60;
    if (targetSec > 0) {
      return (entry.durationSeconds ?? 0) >= targetSec || Boolean(entry.completed);
    }
    return Boolean(entry.completed) || (entry.durationSeconds ?? 0) > 0;
  }
  if (req.type === "text" || req.type === "note") {
    return Boolean(entry.textValue?.trim() || entry.note?.trim() || entry.completed);
  }
  if (req.type === "photo") {
    return Boolean(entry.photoUrl || entry.completed);
  }
  return Boolean(entry.completed);
}

export function computeDayCompletionPercent(
  requirements: ChallengeRequirement[],
  entries: Record<string, RequirementCompletion>
): number {
  const required = requirements.filter((r) => r.required);
  const pool = required.length > 0 ? required : requirements;
  if (pool.length === 0) return 0;

  let totalScore = 0;
  for (const req of pool) {
    const entry = entries[req.id];
    if (isRequirementComplete(req, entry)) {
      totalScore += 1;
    } else if (entry && (req.type === "numeric" || req.type === "quantity") && req.target && req.target > 0) {
      totalScore += clamp((entry.value ?? 0) / req.target, 0, 1);
    } else if (entry && req.type === "duration" && req.target && req.target > 0) {
      totalScore += clamp((entry.durationSeconds ?? 0) / (req.target * 60), 0, 1);
    }
  }
  return clamp(Math.round((totalScore / pool.length) * 100), 0, 100);
}

export function isDayFullyCompleted(
  requirements: ChallengeRequirement[],
  entries: Record<string, RequirementCompletion>
): boolean {
  const required = requirements.filter((r) => r.required);
  const pool = required.length > 0 ? required : requirements;
  if (pool.length === 0) return false;
  return pool.every((req) => isRequirementComplete(req, entries[req.id]));
}

export interface ChallengeStats {
  currentDayNumber: number;
  rawDayNumber: number;
  completedDays: number;
  missedDays: number;
  restDays: number;
  currentStreak: number;
  overallProgressPercent: number;
  missedDates: string[];
  policyTriggered: boolean;
  policyActionLabel: string | null;
  dayStatuses: Array<{
    dayNumber: number;
    date: string;
    status: ChallengeDayStatus;
    log?: ChallengeDailyLog;
  }>;
}

export function computeChallengeStats(
  challenge: UserChallenge,
  logs: ChallengeDailyLog[],
  todayKey: string
): ChallengeStats {
  const attemptLogs = logs.filter(
    (l) =>
      l.challengeId === challenge.id &&
      l.attemptNumber === challenge.attemptNumber
  );
  const logByDate = new Map(attemptLogs.map((l) => [l.date, l]));

  const rawDayNumber = getChallengeDayNumber(challenge.startDate, todayKey);
  const currentDayNumber = clamp(rawDayNumber, 1, challenge.durationDays);

  let completedDays = 0;
  let missedDays = 0;
  let restDays = 0;
  const missedDates: string[] = [];
  const dayStatuses: ChallengeStats["dayStatuses"] = [];

  for (let i = 0; i < challenge.durationDays; i++) {
    const dayNumber = i + 1;
    const date = addDaysToKey(challenge.startDate, i);
    const log = logByDate.get(date);
    let status: ChallengeDayStatus;

    if (log?.status === "rest") {
      status = "rest";
      restDays += 1;
    } else if (log?.status === "completed") {
      status = "completed";
      completedDays += 1;
    } else if (date > todayKey) {
      status = "upcoming";
    } else if (date === todayKey) {
      status = "in_progress";
    } else {
      status = "missed";
      missedDays += 1;
      missedDates.push(date);
    }

    dayStatuses.push({ dayNumber, date, status, log });
  }

  let currentStreak = 0;
  const startIdx = Math.min(rawDayNumber - 1, challenge.durationDays - 1);
  for (let i = startIdx; i >= 0; i--) {
    const ds = dayStatuses[i];
    if (ds.status === "completed") {
      currentStreak += 1;
    } else if (ds.status === "rest") {
      continue;
    } else if (ds.date === todayKey && ds.status === "in_progress") {
      continue;
    } else {
      break;
    }
  }

  const countableDays = Math.max(challenge.durationDays - restDays, 1);
  const overallProgressPercent = clamp(
    Math.round((completedDays / countableDays) * 100),
    0,
    100
  );

  let policyTriggered = false;
  let policyActionLabel: string | null = null;
  if (challenge.status === "active" && missedDays > 0) {
    if (challenge.missedDayPolicy === "restart_day_1") {
      policyTriggered = true;
      policyActionLabel = "Strict rule triggered — missed day requires restart from Day 1";
    } else if (
      challenge.missedDayPolicy === "limited_misses" &&
      typeof challenge.maxMissedDays === "number" &&
      missedDays > challenge.maxMissedDays
    ) {
      policyTriggered = true;
      policyActionLabel = `Grace limit exceeded (${missedDays}/${challenge.maxMissedDays} missed days)`;
    } else if (challenge.missedDayPolicy === "pause") {
      policyTriggered = true;
      policyActionLabel = "Pause policy triggered — consider pausing to regroup";
    }
  }

  return {
    currentDayNumber,
    rawDayNumber,
    completedDays,
    missedDays,
    restDays,
    currentStreak,
    overallProgressPercent,
    missedDates,
    policyTriggered,
    policyActionLabel,
    dayStatuses,
  };
}

// ===============================================================
// SUPABASE CRUD
// ===============================================================

export async function listCustomChallengeTemplates(
  uid: string
): Promise<ChallengeTemplate[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("challenge_templates")
    .select("*")
    .eq("user_id", uid)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromChallengeTemplateRow);
}

export async function saveCustomChallengeTemplate(
  uid: string,
  input: Omit<ChallengeTemplate, "id" | "isBuiltIn" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<ChallengeTemplate> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("ctpl");
  const record: ChallengeTemplate = {
    ...input,
    id,
    name: input.name.trim(),
    description: input.description.trim(),
    icon: input.icon || "trophy",
    color: input.color || "#8B5CF6",
    durationDays: clamp(Math.trunc(Number(input.durationDays) || 30), 1, 366),
    isBuiltIn: false,
    objectives: input.objectives.filter((s) => s.trim()),
    rules: input.rules.filter((s) => s.trim()),
    preparation: input.preparation.filter((s) => s.trim()),
    completionCriteria: input.completionCriteria.trim(),
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenge_templates")
    .upsert(toChallengeTemplateRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function deleteCustomChallengeTemplate(
  uid: string,
  id: string
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenge_templates")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function listUserChallenges(uid: string): Promise<UserChallenge[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("challenges")
    .select("*")
    .eq("user_id", uid)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromUserChallengeRow);
}

export async function startChallengeFromTemplate(
  uid: string,
  params: {
    template: ChallengeTemplate;
    startDate: string;
    habitLinks: Record<string, string>;
    remindersEnabled: boolean;
    reminderTime: string;
    notificationsEnabled: boolean;
  }
): Promise<UserChallenge> {
  const { template, startDate, habitLinks, remindersEnabled, reminderTime, notificationsEnabled } = params;
  const now = new Date().toISOString();
  const id = generateId("chg");
  const estimatedEndDate = addDaysToKey(startDate, template.durationDays - 1);

  const challenge: UserChallenge = {
    id,
    templateId: template.id,
    name: template.name,
    description: template.description,
    icon: template.icon,
    color: template.color,
    category: template.category,
    difficulty: template.difficulty,
    durationDays: template.durationDays,
    isOfficialRules: template.isOfficialRules,
    adaptationLabel: template.adaptationLabel,
    objectives: [...template.objectives],
    rules: [...template.rules],
    safetyNote: template.safetyNote,
    completionCriteria: template.completionCriteria,
    missedDayPolicy: template.missedDayPolicy,
    maxMissedDays: template.maxMissedDays,
    customPolicyNote: template.customPolicyNote,
    allowRestDays: template.allowRestDays,
    restDaysPerWeek: template.restDaysPerWeek,
    requirements: template.requirements.map((r) => ({ ...r })),
    milestones: template.milestones.map((m) => ({ ...m })),
    habitLinks,
    startDate,
    estimatedEndDate,
    status: "active",
    attemptNumber: 1,
    attempts: [],
    remindersEnabled,
    reminderTime: reminderTime || "",
    notificationsEnabled,
    celebratedMilestones: [],
    commitmentConfirmedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenges")
    .upsert(toUserChallengeRow(uid, challenge), { onConflict: "id" });
  if (error) throw error;
  return challenge;
}

export async function saveUserChallenge(
  uid: string,
  challenge: UserChallenge
): Promise<UserChallenge> {
  const now = new Date().toISOString();
  const record: UserChallenge = { ...challenge, updatedAt: now };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenges")
    .upsert(toUserChallengeRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function deleteUserChallenge(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenges")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function restartChallengeAttempt(
  uid: string,
  challenge: UserChallenge,
  stats: ChallengeStats,
  todayKey: string,
  reason: "missed_day" | "manual_restart"
): Promise<UserChallenge> {
  const now = new Date().toISOString();
  const archivedAttempt = {
    attemptNumber: challenge.attemptNumber,
    startDate: challenge.startDate,
    endDate: todayKey,
    completedDays: stats.completedDays,
    totalDays: challenge.durationDays,
    reason,
    endedAt: now,
  };

  const updated: UserChallenge = {
    ...challenge,
    startDate: todayKey,
    estimatedEndDate: addDaysToKey(todayKey, challenge.durationDays - 1),
    status: "active",
    attemptNumber: challenge.attemptNumber + 1,
    attempts: [...challenge.attempts, archivedAttempt],
    celebratedMilestones: [],
    commitmentConfirmedAt: now,
    updatedAt: now,
  };
  return saveUserChallenge(uid, updated);
}

export async function listChallengeLogs(uid: string): Promise<ChallengeDailyLog[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("challenge_logs")
    .select("*")
    .eq("user_id", uid);
  if (error) throw error;
  return (data ?? []).map(fromChallengeLogRow);
}

export async function saveChallengeRequirementUpdate(
  uid: string,
  params: {
    challenge: UserChallenge;
    date: string;
    requirementId: string;
    update: RequirementCompletion;
    existingLog?: ChallengeDailyLog;
    existingHabitLogs?: HabitLog[];
  }
): Promise<{ log: ChallengeDailyLog; syncedHabitLog?: HabitLog }> {
  const { challenge, date, requirementId, update, existingLog, existingHabitLogs } = params;
  const now = new Date().toISOString();
  const id = challengeLogId(challenge.id, challenge.attemptNumber, date);

  const nextEntries: Record<string, RequirementCompletion> = {
    ...(existingLog?.entries ?? {}),
    [requirementId]: {
      ...update,
      completedAt: update.completed ? update.completedAt ?? now : undefined,
    },
  };

  const dayNumber = clamp(
    getChallengeDayNumber(challenge.startDate, date),
    1,
    challenge.durationDays
  );
  const completionPercent = computeDayCompletionPercent(
    challenge.requirements,
    nextEntries
  );
  const allDone = isDayFullyCompleted(challenge.requirements, nextEntries);

  const log: ChallengeDailyLog = {
    id,
    challengeId: challenge.id,
    attemptNumber: challenge.attemptNumber,
    date,
    dayNumber,
    status: allDone ? "completed" : "in_progress",
    completionPercent,
    entries: nextEntries,
    dayNote: existingLog?.dayNote ?? "",
    createdAt: existingLog?.createdAt ?? now,
    updatedAt: now,
  };

  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenge_logs")
    .upsert(toChallengeLogRow(uid, log), {
      onConflict: "user_id,challenge_id,attempt_number,date",
    });
  if (error) throw error;

  let syncedHabitLog: HabitLog | undefined;
  const linkedHabitId = challenge.habitLinks?.[requirementId];
  const reqDef = challenge.requirements.find((r) => r.id === requirementId);
  if (linkedHabitId && reqDef) {
    const reqDone = isRequirementComplete(reqDef, nextEntries[requirementId]);
    const existingHLog = existingHabitLogs?.find(
      (hl) => hl.habitId === linkedHabitId && hl.date === date
    );
    if (!existingHLog || existingHLog.completed !== reqDone) {
      syncedHabitLog = await toggleHabitLog(
        uid,
        linkedHabitId,
        date,
        reqDone,
        reqDone ? 1 : 0,
        existingHLog?.createdAt
      );
    }
  }

  return { log, syncedHabitLog };
}

export async function toggleChallengeRestDay(
  uid: string,
  challenge: UserChallenge,
  date: string,
  isRest: boolean,
  existingLog?: ChallengeDailyLog
): Promise<ChallengeDailyLog> {
  const now = new Date().toISOString();
  const id = challengeLogId(challenge.id, challenge.attemptNumber, date);
  const entries = existingLog?.entries ?? {};
  const pct = computeDayCompletionPercent(challenge.requirements, entries);
  const allDone = isDayFullyCompleted(challenge.requirements, entries);

  const log: ChallengeDailyLog = {
    id,
    challengeId: challenge.id,
    attemptNumber: challenge.attemptNumber,
    date,
    dayNumber: clamp(getChallengeDayNumber(challenge.startDate, date), 1, challenge.durationDays),
    status: isRest ? "rest" : allDone ? "completed" : "in_progress",
    completionPercent: isRest ? 100 : pct,
    entries,
    dayNote: existingLog?.dayNote ?? "",
    createdAt: existingLog?.createdAt ?? now,
    updatedAt: now,
  };

  const supabase = requireSupabase();
  const { error } = await supabase
    .from("challenge_logs")
    .upsert(toChallengeLogRow(uid, log), {
      onConflict: "user_id,challenge_id,attempt_number,date",
    });
  if (error) throw error;
  return log;
}

export async function syncHabitToggleToLinkedChallenges(
  uid: string,
  habitId: string,
  date: string,
  completed: boolean,
  challenges: UserChallenge[],
  challengeLogs: ChallengeDailyLog[]
): Promise<ChallengeDailyLog[]> {
  const updatedLogs: ChallengeDailyLog[] = [];
  const activeChallenges = challenges.filter((c) => c.status === "active");

  for (const ch of activeChallenges) {
    const dayNum = getChallengeDayNumber(ch.startDate, date);
    if (dayNum < 1 || dayNum > ch.durationDays) continue;

    const linkedReqIds = Object.entries(ch.habitLinks ?? {})
      .filter(([, hId]) => hId === habitId)
      .map(([rId]) => rId);

    if (linkedReqIds.length === 0) continue;

    let currentLog = challengeLogs.find(
      (l) =>
        l.challengeId === ch.id &&
        l.attemptNumber === ch.attemptNumber &&
        l.date === date
    );

    for (const reqId of linkedReqIds) {
      const req = ch.requirements.find((r) => r.id === reqId);
      if (!req) continue;
      const prevEntry = currentLog?.entries?.[reqId];
      const nextEntry: RequirementCompletion = {
        ...prevEntry,
        completed,
        ...(req.type === "numeric" || req.type === "quantity"
          ? { value: completed ? req.target ?? 1 : 0 }
          : {}),
        ...(req.type === "duration"
          ? { durationSeconds: completed ? (req.target ?? 1) * 60 : 0 }
          : {}),
      };
      const res = await saveChallengeRequirementUpdate(uid, {
        challenge: ch,
        date,
        requirementId: reqId,
        update: nextEntry,
        existingLog: currentLog,
      });
      currentLog = res.log;
    }
    if (currentLog) updatedLogs.push(currentLog);
  }
  return updatedLogs;
}

export function compressImageToDataUrl(file: File, maxDim = 480, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (dataUrl.length > 240_000) {
          resolve(canvas.toDataURL("image/jpeg", 0.52));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
