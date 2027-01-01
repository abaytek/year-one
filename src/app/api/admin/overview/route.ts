import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { addDaysToKey, getTodayKey } from "@/lib/utils";

export async function GET(req: Request) {
  const gate = await requireAdminApi("analytics.view");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { searchParams } = new URL(req.url);
  const rangeParam = searchParams.get("range") || "30d";
  const customStart = searchParams.get("start");
  const customEnd = searchParams.get("end");

  const todayKey = getTodayKey("UTC");
  const endDate =
    rangeParam === "custom" && customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd)
      ? customEnd
      : todayKey;

  const startDate =
    rangeParam === "7d"
      ? addDaysToKey(todayKey, -6)
      : rangeParam === "90d"
        ? addDaysToKey(todayKey, -89)
        : rangeParam === "12m"
          ? addDaysToKey(todayKey, -364)
          : rangeParam === "custom" && customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart)
            ? customStart
            : addDaysToKey(todayKey, -29);

  const weekStart = addDaysToKey(todayKey, -6);
  const monthStart = addDaysToKey(todayKey, -29);
  const startIso = `${startDate}T00:00:00.000Z`;
  const endIso = `${endDate}T23:59:59.999Z`;

  // Efficient parallel head-count & bounded date-range queries (never fetches full DB!)
  const [
    totalUsersRes,
    newUsersRes,
    totalHabitsRes,
    totalChallengesRes,
    activeParticipantsRes,
    completedChallengesRes,
    unlockedAchievementsRes,
    recentProfilesRes,
    actRangeRes,
    habRangeRes,
    chRangeRes,
  ] = await Promise.all([
    admin.from("profiles").select("*", { count: "exact", head: true }),
    admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startIso)
      .lte("created_at", endIso),
    admin.from("habits").select("*", { count: "exact", head: true }),
    admin.from("challenge_templates").select("*", { count: "exact", head: true }),
    admin
      .from("challenges")
      .select("user_id", { count: "exact" })
      .eq("status", "active"),
    admin
      .from("challenges")
      .select("*", { count: "exact", head: true })
      .eq("status", "completed"),
    admin.from("user_achievements").select("*", { count: "exact", head: true }),
    admin
      .from("profiles")
      .select("created_at, last_login_at")
      .gte("created_at", startIso)
      .lte("created_at", endIso)
      .limit(5000),
    admin
      .from("activities")
      .select("date, user_id, status")
      .gte("date", startDate)
      .lte("date", endDate)
      .limit(20000),
    admin
      .from("habit_logs")
      .select("date, user_id, completed")
      .gte("date", startDate)
      .lte("date", endDate)
      .eq("completed", true)
      .limit(20000),
    admin
      .from("challenge_logs")
      .select("date, user_id, status")
      .gte("date", startDate)
      .lte("date", endDate)
      .limit(20000),
  ]);

  const activeTodaySet = new Set<string>();
  const activeWeekSet = new Set<string>();
  const activeMonthSet = new Set<string>();

  const dailyUsers = new Map<string, Set<string>>();
  const habitByDate = new Map<string, number>();
  const chActiveByDate = new Map<string, number>();
  const chCompletedByDate = new Map<string, number>();
  const newUsersByDate = new Map<string, number>();

  const recordActive = (d: string, uid: string) => {
    if (d === todayKey) activeTodaySet.add(uid);
    if (d >= weekStart) activeWeekSet.add(uid);
    if (d >= monthStart) activeMonthSet.add(uid);
    const set = dailyUsers.get(d) ?? new Set<string>();
    set.add(uid);
    dailyUsers.set(d, set);
  };

  for (const r of actRangeRes.data ?? []) {
    const d = String(r.date).slice(0, 10);
    if (r.status === "completed") recordActive(d, r.user_id as string);
  }
  for (const r of habRangeRes.data ?? []) {
    const d = String(r.date).slice(0, 10);
    recordActive(d, r.user_id as string);
    habitByDate.set(d, (habitByDate.get(d) ?? 0) + 1);
  }
  for (const r of chRangeRes.data ?? []) {
    const d = String(r.date).slice(0, 10);
    recordActive(d, r.user_id as string);
    chActiveByDate.set(d, (chActiveByDate.get(d) ?? 0) + 1);
    if (r.status === "completed") {
      chCompletedByDate.set(d, (chCompletedByDate.get(d) ?? 0) + 1);
    }
  }
  for (const r of recentProfilesRes.data ?? []) {
    const d = String(r.created_at).slice(0, 10);
    newUsersByDate.set(d, (newUsersByDate.get(d) ?? 0) + 1);
  }

  // Unique active challenge participants
  const participantUsers = new Set(
    (activeParticipantsRes.data ?? []).map((r) => r.user_id as string)
  );

  // Build daily series
  const series: Array<{
    date: string;
    newUsers: number;
    dau: number;
    wau: number;
    mau: number;
    habitCheckins: number;
    challengeLogs: number;
    challengeCompletedDays: number;
  }> = [];

  let cursor = startDate;
  let guard = 0;
  const rollingDays: Array<{ date: string; users: Set<string> }> = [];
  while (cursor <= endDate && guard < 400) {
    const dayUsers = dailyUsers.get(cursor) ?? new Set<string>();
    rollingDays.push({ date: cursor, users: dayUsers });

    const wStart = addDaysToKey(cursor, -6);
    const mStart = addDaysToKey(cursor, -29);
    const wSet = new Set<string>();
    const mSet = new Set<string>();
    for (const rd of rollingDays) {
      if (rd.date >= mStart) {
        rd.users.forEach((u) => mSet.add(u));
        if (rd.date >= wStart) {
          rd.users.forEach((u) => wSet.add(u));
        }
      }
    }

    series.push({
      date: cursor,
      newUsers: newUsersByDate.get(cursor) ?? 0,
      dau: dayUsers.size,
      wau: wSet.size,
      mau: mSet.size,
      habitCheckins: habitByDate.get(cursor) ?? 0,
      challengeLogs: chActiveByDate.get(cursor) ?? 0,
      challengeCompletedDays: chCompletedByDate.get(cursor) ?? 0,
    });
    cursor = addDaysToKey(cursor, 1);
    guard += 1;
  }

  return NextResponse.json({
    ok: true,
    range: { startDate, endDate, key: rangeParam },
    computedAt: new Date().toISOString(),
    dataSource: "realtime_supabase",
    kpis: {
      totalUsers: totalUsersRes.count ?? 0,
      activeToday: activeTodaySet.size,
      activeWeek: activeWeekSet.size,
      activeMonth: activeMonthSet.size,
      newUsersInRange: newUsersRes.count ?? 0,
      totalHabits: totalHabitsRes.count ?? 0,
      totalChallengeTemplates: totalChallengesRes.count ?? 0,
      activeChallengeParticipants: participantUsers.size,
      completedChallenges: completedChallengesRes.count ?? 0,
      unlockedAchievements: unlockedAchievementsRes.count ?? 0,
    },
    series,
  });
}
