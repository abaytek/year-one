"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";

export function WeeklyPerformanceChart({
  data,
}: {
  data: Array<{ date: string; label: string; completed: number; completion: number }>;
}) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="yoWeeklyBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#4748CF" />
              <stop offset="100%" stopColor="#1919B6" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            domain={[0, 100]}
            unit="%"
          />
          <RechartsTooltip
            cursor={{ fill: "rgba(139,92,246,0.08)" }}
            contentStyle={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-strong)",
              borderRadius: "12px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
            formatter={(val) => [`${val}%`, "Completion"]}
          />
          <Bar
            dataKey="completion"
            fill="url(#yoWeeklyBar)"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
