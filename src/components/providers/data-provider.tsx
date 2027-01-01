"use client";

import * as React from "react";
import { useAuth, applyThemeClass } from "./auth-provider";
import {
  getUserSettings,
  listCategories,
  listNotifications,
  listTemplates,
} from "@/lib/services/settings.service";
import { listGoals, listMilestones } from "@/lib/services/goals.service";
import {
  listActivities,
  listDailyEntries,
} from "@/lib/services/daily.service";
import { listHabits, listHabitLogs } from "@/lib/services/habits.service";
import {
  listChallengeLogs,
  listCustomChallengeTemplates,
  listUserChallenges,
} from "@/lib/services/challenges.service";
import { listJournalEntries } from "@/lib/services/journal.service";
import { createDefaultUserSettings } from "@/lib/constants";
import type {
  Activity,
  ActivityTemplate,
  AppNotification,
  Category,
  ChallengeDailyLog,
  ChallengeTemplate,
  DailyEntry,
  Goal,
  Habit,
  HabitLog,
  JournalEntry,
  Milestone,
  UserChallenge,
  UserSettings,
} from "@/lib/types";
import { detectBrowserTimezone, getTodayKey } from "@/lib/utils";
import { toast } from "sonner";

interface DataContextValue {
  settings: UserSettings;
  categories: Category[];
  goals: Goal[];
  milestones: Milestone[];
  activities: Activity[];
  dailyEntries: DailyEntry[];
  habits: Habit[];
  habitLogs: HabitLog[];
  challengeTemplates: ChallengeTemplate[];
  challenges: UserChallenge[];
  challengeLogs: ChallengeDailyLog[];
  journalEntries: JournalEntry[];
  templates: ActivityTemplate[];
  notifications: AppNotification[];
  todayKey: string;
  loadingData: boolean;
  activeYear: number;
  setActiveYear: (year: number) => void;
  setSettingsLocal: (settings: UserSettings) => void;
  refreshAll: () => Promise<void>;
  refreshGoals: () => Promise<void>;
  refreshActivities: () => Promise<void>;
  refreshHabits: () => Promise<void>;
  refreshChallenges: () => Promise<void>;
  refreshJournal: () => Promise<void>;
  refreshMeta: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  upsertActivityLocal: (activity: Activity) => void;
  upsertActivitiesBatchLocal: (updates: Activity[]) => void;
  removeActivityLocal: (id: string) => void;
  removeActivitiesBatchLocal: (ids: string[]) => void;
  replaceActivitiesLocal: (next: Activity[]) => void;
  upsertHabitLogLocal: (log: HabitLog) => void;
  upsertChallengeLocal: (challenge: UserChallenge) => void;
  removeChallengeLocal: (id: string) => void;
  upsertChallengeLogLocal: (log: ChallengeDailyLog) => void;
}

const DataContext = React.createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, initialSettings } = useAuth();
  const [settings, setSettings] = React.useState<UserSettings>(
    () => initialSettings ?? createDefaultUserSettings(detectBrowserTimezone())
  );
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [goals, setGoals] = React.useState<Goal[]>([]);
  const [milestones, setMilestones] = React.useState<Milestone[]>([]);
  const [activities, setActivities] = React.useState<Activity[]>([]);
  const [dailyEntries, setDailyEntries] = React.useState<DailyEntry[]>([]);
  const [habits, setHabits] = React.useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = React.useState<HabitLog[]>([]);
  const [challengeTemplates, setChallengeTemplates] = React.useState<ChallengeTemplate[]>([]);
  const [challenges, setChallenges] = React.useState<UserChallenge[]>([]);
  const [challengeLogs, setChallengeLogs] = React.useState<ChallengeDailyLog[]>([]);
  const [journalEntries, setJournalEntries] = React.useState<JournalEntry[]>([]);
  const [templates, setTemplates] = React.useState<ActivityTemplate[]>([]);
  const [notifications, setNotifications] = React.useState<AppNotification[]>([]);
  const [loadingData, setLoadingData] = React.useState(true);
  const [activeYear, setActiveYear] = React.useState<number>(
    initialSettings?.activeYear ?? 2027
  );

  const todayKey = React.useMemo(
    () => getTodayKey(settings.timezone),
    [settings.timezone]
  );

  const setSettingsLocal = React.useCallback((next: UserSettings) => {
    setSettings(next);
    applyThemeClass(next.theme);
  }, []);

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [s, cats, g, ms, acts, entries, habs, hLogs, j, tpls, ntfs] =
          await Promise.all([
            getUserSettings(user.uid),
            listCategories(user.uid),
            listGoals(user.uid),
            listMilestones(user.uid),
            listActivities(user.uid, activeYear),
            listDailyEntries(user.uid, activeYear),
            listHabits(user.uid),
            listHabitLogs(user.uid, activeYear),
            listJournalEntries(user.uid),
            listTemplates(user.uid),
            listNotifications(user.uid),
          ]);
        if (cancelled) return;
        if (s) {
          setSettings(s);
          applyThemeClass(s.theme);
        }
        setCategories(cats);
        setGoals(g);
        setMilestones(ms);
        setActivities(acts);
        setDailyEntries(entries);
        setHabits(habs);
        setHabitLogs(hLogs);
        setJournalEntries(j);
        setTemplates(tpls);
        setNotifications(ntfs);

        // Load challenges non-blockingly so core workspace renders fast even on fresh rule deploys
        Promise.all([
          listCustomChallengeTemplates(user.uid),
          listUserChallenges(user.uid),
          listChallengeLogs(user.uid),
        ])
          .then(([cTpls, chgs, cLogs]) => {
            if (cancelled) return;
            setChallengeTemplates(cTpls);
            setChallenges(chgs);
            setChallengeLogs(cLogs);
          })
          .catch((err) => {
            console.warn("Challenges load skipped:", err);
          });
      } catch (err) {
        console.error("Workspace load failed:", err);
        if (!cancelled) toast.error("Could not load some workspace records.");
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, activeYear]);

  const refreshAll = React.useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [s, cats, g, ms, acts, entries, habs, hLogs, j, tpls, ntfs] =
        await Promise.all([
          getUserSettings(user.uid),
          listCategories(user.uid),
          listGoals(user.uid),
          listMilestones(user.uid),
          listActivities(user.uid, activeYear),
          listDailyEntries(user.uid, activeYear),
          listHabits(user.uid),
          listHabitLogs(user.uid, activeYear),
          listJournalEntries(user.uid),
          listTemplates(user.uid),
          listNotifications(user.uid),
        ]);
      if (s) {
        setSettings(s);
        applyThemeClass(s.theme);
      }
      setCategories(cats);
      setGoals(g);
      setMilestones(ms);
      setActivities(acts);
      setDailyEntries(entries);
      setHabits(habs);
      setHabitLogs(hLogs);
      setJournalEntries(j);
      setTemplates(tpls);
      setNotifications(ntfs);
    } finally {
      setLoadingData(false);
    }
  }, [user, activeYear]);

  const refreshGoals = React.useCallback(async () => {
    if (!user) return;
    const [g, ms] = await Promise.all([listGoals(user.uid), listMilestones(user.uid)]);
    setGoals(g);
    setMilestones(ms);
  }, [user]);

  const refreshActivities = React.useCallback(async () => {
    if (!user) return;
    const [acts, entries] = await Promise.all([
      listActivities(user.uid, activeYear),
      listDailyEntries(user.uid, activeYear),
    ]);
    setActivities(acts);
    setDailyEntries(entries);
  }, [user, activeYear]);

  const refreshHabits = React.useCallback(async () => {
    if (!user) return;
    const [habs, hLogs] = await Promise.all([
      listHabits(user.uid),
      listHabitLogs(user.uid, activeYear),
    ]);
    setHabits(habs);
    setHabitLogs(hLogs);
  }, [user, activeYear]);

  const refreshChallenges = React.useCallback(async () => {
    if (!user) return;
    const [cTpls, chgs, cLogs] = await Promise.all([
      listCustomChallengeTemplates(user.uid),
      listUserChallenges(user.uid),
      listChallengeLogs(user.uid),
    ]);
    setChallengeTemplates(cTpls);
    setChallenges(chgs);
    setChallengeLogs(cLogs);
  }, [user]);

  const refreshJournal = React.useCallback(async () => {
    if (!user) return;
    setJournalEntries(await listJournalEntries(user.uid));
  }, [user]);

  const refreshMeta = React.useCallback(async () => {
    if (!user) return;
    const [s, cats, tpls] = await Promise.all([
      getUserSettings(user.uid),
      listCategories(user.uid),
      listTemplates(user.uid),
    ]);
    if (s) {
      setSettings(s);
      applyThemeClass(s.theme);
    }
    setCategories(cats);
    setTemplates(tpls);
  }, [user]);

  const refreshNotifications = React.useCallback(async () => {
    if (!user) return;
    setNotifications(await listNotifications(user.uid));
  }, [user]);

  const upsertActivityLocal = React.useCallback((activity: Activity) => {
    setActivities((prev) => {
      const idx = prev.findIndex((a) => a.id === activity.id);
      if (idx === -1) return [...prev, activity];
      const next = [...prev];
      next[idx] = activity;
      return next;
    });
  }, []);

  const upsertActivitiesBatchLocal = React.useCallback((updates: Activity[]) => {
    if (updates.length === 0) return;
    setActivities((prev) => {
      const map = new Map(prev.map((a) => [a.id, a]));
      for (const u of updates) map.set(u.id, u);
      return Array.from(map.values());
    });
  }, []);

  const removeActivityLocal = React.useCallback((id: string) => {
    setActivities((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const removeActivitiesBatchLocal = React.useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setActivities((prev) => prev.filter((a) => !idSet.has(a.id)));
  }, []);

  const replaceActivitiesLocal = React.useCallback((next: Activity[]) => {
    setActivities(next);
  }, []);

  const upsertHabitLogLocal = React.useCallback((log: HabitLog) => {
    setHabitLogs((prev) => {
      const idx = prev.findIndex((l) => l.id === log.id);
      if (idx === -1) return [...prev, log];
      const next = [...prev];
      next[idx] = log;
      return next;
    });
  }, []);

  const upsertChallengeLocal = React.useCallback((challenge: UserChallenge) => {
    setChallenges((prev) => {
      const idx = prev.findIndex((c) => c.id === challenge.id);
      if (idx === -1) return [challenge, ...prev];
      const next = [...prev];
      next[idx] = challenge;
      return next;
    });
  }, []);

  const removeChallengeLocal = React.useCallback((id: string) => {
    setChallenges((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const upsertChallengeLogLocal = React.useCallback((log: ChallengeDailyLog) => {
    setChallengeLogs((prev) => {
      const idx = prev.findIndex((l) => l.id === log.id);
      if (idx === -1) return [...prev, log];
      const next = [...prev];
      next[idx] = log;
      return next;
    });
  }, []);

  return (
    <DataContext.Provider
      value={{
        settings,
        categories,
        goals,
        milestones,
        activities,
        dailyEntries,
        habits,
        habitLogs,
        challengeTemplates,
        challenges,
        challengeLogs,
        journalEntries,
        templates,
        notifications,
        todayKey,
        loadingData,
        activeYear,
        setActiveYear,
        setSettingsLocal,
        refreshAll,
        refreshGoals,
        refreshActivities,
        refreshHabits,
        refreshChallenges,
        refreshJournal,
        refreshMeta,
        refreshNotifications,
        upsertActivityLocal,
        upsertActivitiesBatchLocal,
        removeActivityLocal,
        removeActivitiesBatchLocal,
        replaceActivitiesLocal,
        upsertHabitLogLocal,
        upsertChallengeLocal,
        removeChallengeLocal,
        upsertChallengeLogLocal,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = React.useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
