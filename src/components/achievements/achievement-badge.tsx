"use client";

import * as React from "react";
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  CheckSquare,
  Crown,
  Flame,
  GraduationCap,
  Layers,
  Medal,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import type {
  AchievementRarity,
  AchievementTheme,
} from "@/lib/achievements/definitions";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ElementType> = {
  award: Award,
  "book-open": BookOpen,
  calendar: Calendar,
  "calendar-check": CalendarCheck2,
  "check-circle": CheckCircle2,
  "check-square": CheckSquare,
  crown: Crown,
  flame: Flame,
  "graduation-cap": GraduationCap,
  layers: Layers,
  medal: Medal,
  shield: Shield,
  sparkles: Sparkles,
  star: Star,
  target: Target,
  trophy: Trophy,
  zap: Zap,
};

const THEME_STYLES: Record<
  AchievementTheme,
  { bg: string; ring: string; iconColor: string; glow: string }
> = {
  indigo: {
    bg: "bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#6E6DF2_100%)]",
    ring: "ring-[#6366F1]/45",
    iconColor: "text-white",
    glow: "shadow-[0_0_24px_rgba(71,72,207,0.38)]",
  },
  violet: {
    bg: "bg-[linear-gradient(135deg,#4748CF_0%,#7C3AED_55%,#A78BFA_100%)]",
    ring: "ring-[#8B5CF6]/45",
    iconColor: "text-white",
    glow: "shadow-[0_0_24px_rgba(139,92,246,0.4)]",
  },
  emerald: {
    bg: "bg-[linear-gradient(135deg,#355D22_0%,#4E7D32_52%,#7FB35D_100%)]",
    ring: "ring-[#629543]/45",
    iconColor: "text-white",
    glow: "shadow-[0_0_24px_rgba(98,149,67,0.38)]",
  },
  gold: {
    bg: "bg-[linear-gradient(135deg,#92400E_0%,#D97706_52%,#FBBF24_100%)]",
    ring: "ring-amber-400/55",
    iconColor: "text-white",
    glow: "shadow-[0_0_28px_rgba(245,158,11,0.42)]",
  },
};

export function AchievementBadgeIcon({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  const Icon = ICON_MAP[icon] ?? Trophy;
  return <Icon className={className} />;
}

interface AchievementBadgeProps {
  icon: string;
  theme?: AchievementTheme;
  rarity?: AchievementRarity;
  unlocked?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  glow?: boolean;
  className?: string;
}

export function AchievementBadge({
  icon,
  theme = "indigo",
  rarity = "common",
  unlocked = true,
  size = "md",
  glow = false,
  className,
}: AchievementBadgeProps) {
  const style = THEME_STYLES[theme] ?? THEME_STYLES.indigo;
  const dims =
    size === "sm"
      ? "h-10 w-10 rounded-xl"
      : size === "lg"
        ? "h-16 w-16 rounded-2xl"
        : size === "xl"
          ? "h-22 w-22 rounded-[26px]"
          : "h-12 w-12 rounded-2xl";
  const iconDims =
    size === "sm"
      ? "h-4.5 w-4.5"
      : size === "lg"
        ? "h-7 w-7"
        : size === "xl"
          ? "h-10 w-10"
          : "h-5.5 w-5.5";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center shrink-0 ring-1 transition-transform",
        dims,
        unlocked
          ? cn(style.bg, style.ring, glow && style.glow)
          : "bg-[var(--bg-elevated)] ring-[var(--border-subtle)] opacity-45 grayscale",
        unlocked && rarity === "legendary" && "ring-2 ring-amber-300/70",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(180deg,rgba(255,255,255,0.22)_0%,transparent_55%)]"
      />
      <AchievementBadgeIcon
        icon={icon}
        className={cn(
          iconDims,
          "relative z-10",
          unlocked ? style.iconColor : "text-[var(--text-tertiary)]"
        )}
      />
    </div>
  );
}
