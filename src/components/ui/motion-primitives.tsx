"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CircularProgressProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  className?: string;
  id?: string;
}

export function CircularProgress({
  value,
  size = 84,
  strokeWidth = 7,
  label,
  sublabel,
  className,
  id = "yo-ring",
}: CircularProgressProps) {
  const pct = Math.min(Math.max(value, 0), 100);
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div
      className={cn("relative inline-flex items-center justify-center shrink-0", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1919B6" />
            <stop offset="55%" stopColor="#4748CF" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--bg-elevated)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.65, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-sm font-semibold tabular-nums leading-none">
          {label ?? `${Math.round(pct)}%`}
        </span>
        {sublabel && (
          <span className="text-[9px] text-[var(--text-tertiary)] mt-0.5 leading-none">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Smooth number count-up driven exclusively inside requestAnimationFrame callbacks.
 */
export function AnimatedNumber({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = React.useState(value);
  const prevRef = React.useRef(value);

  React.useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = value;
    if (start === end) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = prefersReduced ? 0 : 380;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      if (duration === 0) {
        setDisplay(end);
        return;
      }
      const t = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {display}
      {suffix}
    </span>
  );
}

const BURST_PARTICLES = [
  { x: -34, y: -28, color: "#8B5CF6" },
  { x: -16, y: -40, color: "#4748CF" },
  { x: 10, y: -42, color: "#629543" },
  { x: 32, y: -30, color: "#8B5CF6" },
  { x: -38, y: 6, color: "#629543" },
  { x: 38, y: 4, color: "#4748CF" },
  { x: -22, y: 24, color: "#1919B6" },
  { x: 24, y: 22, color: "#629543" },
];

/**
 * Pure keyed Framer Motion celebration burst for completed goals or milestones.
 */
export function CelebrationBurst({
  triggerKey,
  className,
}: {
  triggerKey: number;
  className?: string;
}) {
  if (!triggerKey) return null;

  return (
    <div
      key={triggerKey}
      className={cn(
        "pointer-events-none fixed inset-0 z-[100] flex items-center justify-center",
        className
      )}
      aria-hidden="true"
    >
      <div className="relative">
        {BURST_PARTICLES.map((p, idx) => (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 0, scale: 0.5, opacity: 1 }}
            animate={{ x: p.x * 2.1, y: p.y * 2.1, scale: 1.15, opacity: 0 }}
            transition={{ duration: 0.85, ease: "easeOut" }}
            className="absolute h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: p.color }}
          />
        ))}
      </div>
    </div>
  );
}
