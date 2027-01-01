"use client";

import * as React from "react";
import {
  Activity,
  Award,
  Flame,
  RefreshCw,
  Repeat,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import { addDaysToKey, cn, getTodayKey } from "@/lib/utils";
import { toast } from "sonner";

interface OverviewResponse {
  ok: boolean;
  range: { startDate: string; endDate: string; key: string };
  computedAt: string;
  dataSource: string;
  kpis: {
    totalUsers: number;
    activeToday: number;
    activeWeek: number;
    activeMonth: number;
    newUsersInRange: number;
    totalHabits: number;
    totalChallengeTemplates: number;
    activeChallengeParticipants: number;
    completedChallenges: number;
    unlockedAchievements: number;
  };
  series: Array<{
    date: string;
    newUsers: number;
    dau: number;
    wau: number;
    mau: number;
    habitCheckins: number;
    challengeLogs: number;
    challengeCompletedDays: number;
  }>;
}

export function AdminOverviewClient({
  title = "Admin Overview",
  subtitle = "Real-time platform metrics powered directly by Supabase PostgreSQL.",
}: {
  title?: string;
  subtitle?: string;
}) {
  const todayKey = getTodayKey("UTC");
  const [range, setRange] = React.useState<"7d" | "30d" | "90d" | "12m" | "custom">("30d");
  const [customStart, setCustomStart] = React.useState(() => addDaysToKey(todayKey, -29));
  const [customEnd, setCustomEnd] = React.useState(todayKey);
  const [data, setData] = React.useState<OverviewResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ range });
      if (range === "custom") {
        qs.set("start", customStart);
        qs.set("end", customEnd);
      }
      const res = await fetch(`/api/admin/overview?${qs.toString()}`);
      const json = (await res.json()) as OverviewResponse & { error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not load analytics.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error while loading admin overview.");
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({ range });
        if (range === "custom") {
          qs.set("start", customStart);
          qs.set("end", customEnd);
        }
        const res = await fetch(`/api/admin/overview?${qs.toString()}`);
        const json = (await res.json()) as OverviewResponse & { error?: string };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setError(json.error || "Could not load analytics.");
          return;
        }
        setData(json);
        setError("");
      } catch {
        if (!cancelled) setError("Network error while loading admin overview.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [range, customStart, customEnd]);

  const kpis = data?.kpis;
  const chartData = (data?.series ?? []).map((p) => ({
    ...p,
    label: p.date.slice(5),
  }));

  return (
    <div className="space-y-6">
      {/* Header & Range Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            <span className="text-gradient">{title}</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-[10px] border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)]">
            LIVE · Real-time DB counts
          </Badge>
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1">
            {(["7d", "30d", "90d", "12m", "custom"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-mono transition-colors cursor-pointer",
                  range === r
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="icon-sm"
            variant="secondary"
            onClick={() => {
              void fetchData();
              toast.success("Refreshed metrics");
            }}
            aria-label="Refresh metrics"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {range === "custom" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
          <DatePicker value={customStart} onChange={setCustomStart} todayKey={todayKey} label="Start date" />
          <DatePicker value={customEnd} onChange={setCustomEnd} todayKey={todayKey} label="End date" />
        </div>
      )}

      {error && (
        <Card className="border-red-500/30">
          <CardContent className="py-6 text-xs text-red-400">{error}</CardContent>
        </Card>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: "Total Users", value: kpis?.totalUsers, icon: Users, color: "text-[#a78bfa]" },
          { label: "Active Today", value: kpis?.activeToday, icon: Activity, color: "text-[var(--success)]" },
          { label: "Active This Week", value: kpis?.activeWeek, icon: Activity, color: "text-emerald-400" },
          { label: "Active This Month", value: kpis?.activeMonth, icon: Activity, color: "text-[#818cf8]" },
          { label: `New (${range})`, value: kpis?.newUsersInRange, icon: UserPlus, color: "text-[#a78bfa]" },
          { label: "Total Habits", value: kpis?.totalHabits, icon: Repeat, color: "text-emerald-400" },
          { label: "Challenge Templates", value: kpis?.totalChallengeTemplates, icon: Flame, color: "text-amber-400" },
          { label: "Active Participants", value: kpis?.activeChallengeParticipants, icon: Users, color: "text-[#818cf8]" },
          { label: "Completed Challenges", value: kpis?.completedChallenges, icon: Award, color: "text-amber-400" },
          { label: "Unlocked Achievements", value: kpis?.unlockedAchievements, icon: Trophy, color: "text-amber-300" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="gradient-border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-tertiary)]">
                  <span className="truncate">{item.label}</span>
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", item.color)} />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                  {loading && !kpis ? "—" : (item.value ?? 0).toLocaleString()}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Active Users (DAU / WAU / MAU)</CardTitle>
            <CardDescription className="text-xs">
              Unique users completing a task, habit, or challenge day.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#92929F" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#92929F" }} />
                <Tooltip
                  contentStyle={{
                    background: "#19191F",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="mau" name="MAU" stroke="#4748CF" fill="#4748CF" fillOpacity={0.14} />
                <Area type="monotone" dataKey="wau" name="WAU" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.18} />
                <Area type="monotone" dataKey="dau" name="DAU" stroke="#629543" fill="#629543" fillOpacity={0.22} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">New User Signups</CardTitle>
            <CardDescription className="text-xs">Daily registrations over selected range.</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#92929F" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#92929F" }} />
                <Tooltip
                  contentStyle={{
                    background: "#19191F",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="newUsers" name="New Users" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Habit Check-In Activity</CardTitle>
            <CardDescription className="text-xs">Completed daily habit logs platform-wide.</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#92929F" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#92929F" }} />
                <Tooltip
                  contentStyle={{
                    background: "#19191F",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="habitCheckins" name="Habit Check-ins" stroke="#629543" fill="#629543" fillOpacity={0.22} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Challenge Participation &amp; Completion</CardTitle>
            <CardDescription className="text-xs">Daily challenge logs vs fully completed days.</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#92929F" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#92929F" }} />
                <Tooltip
                  contentStyle={{
                    background: "#19191F",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="challengeLogs" name="Active Logs" fill="#4748CF" radius={[4, 4, 0, 0]} />
                <Bar dataKey="challengeCompletedDays" name="Completed Days" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {data?.computedAt && (
        <p className="text-[10px] font-mono text-[var(--text-tertiary)] text-right">
          Snapshot computed at {new Date(data.computedAt).toLocaleString()} · Range {data.range.startDate} to {data.range.endDate}
        </p>
      )}
    </div>
  );
}
