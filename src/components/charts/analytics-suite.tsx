"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "var(--bg-card)",
  border: "1px solid var(--border-strong)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--text-primary)",
};

export function DailyActivityAreaChart({
  data,
}: {
  data: Array<{ label: string; completed: number; completion: number }>;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 6, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="dailyAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
              <stop offset="55%" stopColor="#4748CF" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#1919B6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--text-tertiary)", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <RechartsTooltip contentStyle={tooltipStyle} />
          <Area type="monotone" dataKey="completed" stroke="#8B5CF6" strokeWidth={2.25} fill="url(#dailyAreaGrad)" name="Completed" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeeklyBarChart({
  data,
}: {
  data: Array<{ week: string; completion: number; activeDays: number }>;
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id="wkBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#1919B6" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="week" tick={{ fill: "var(--text-tertiary)", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
          <RechartsTooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Completion"]} />
          <Bar dataKey="completion" fill="url(#wkBarGrad)" radius={[6, 6, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyCompletionChart({
  data,
}: {
  data: Array<{ month: string; avgCompletion: number; activeDays: number; completed: number }>;
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id="moBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#84b862" />
              <stop offset="100%" stopColor="#629543" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="month" tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
          <RechartsTooltip contentStyle={tooltipStyle} />
          <Bar dataKey="avgCompletion" fill="url(#moBarGrad)" radius={[6, 6, 0, 0]} name="Completion %" maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPieChart({
  data,
}: {
  data: Array<{ name: string; value: number; color: string }>;
}) {
  if (data.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-xs text-[var(--text-tertiary)] border border-dashed border-[var(--border-subtle)] rounded-xl bg-[var(--bg-secondary)]">
        Complete activities to view category distribution.
      </div>
    );
  }
  return (
    <div className="h-60 w-full flex flex-col sm:flex-row items-center gap-4">
      <div className="h-52 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3} stroke="none">
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Pie>
            <RechartsTooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex-1 space-y-2 w-full">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}
            </span>
            <span className="font-mono text-[var(--text-secondary)] tabular-nums">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GoalProgressBarChart({
  data,
}: {
  data: Array<{ name: string; progress: number }>;
}) {
  if (data.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-xs text-[var(--text-tertiary)] border border-dashed border-[var(--border-subtle)] rounded-xl bg-[var(--bg-secondary)]">
        Add goals to compare progress.
      </div>
    );
  }
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 6, right: 16, left: 10, bottom: 0 }}>
          <defs>
            <linearGradient id="goalBarGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1919B6" />
              <stop offset="55%" stopColor="#4748CF" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
          <YAxis type="category" dataKey="name" width={130} tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <RechartsTooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Progress"]} />
          <Bar dataKey="progress" fill="url(#goalBarGrad)" radius={[0, 6, 6, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
