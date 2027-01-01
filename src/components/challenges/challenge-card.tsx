"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Flame,
  ArrowRight,
  Pencil,
  Trash2,
} from "lucide-react";
import type { ChallengeTemplate } from "@/lib/types";
import {
  CHALLENGE_CATEGORY_META,
  CHALLENGE_DIFFICULTY_META,
  MISSED_DAY_POLICY_META,
} from "@/lib/challenges/templates";
import { ChallengeIcon } from "./challenge-icon";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface ChallengeCardProps {
  template: ChallengeTemplate;
  onSelect: (template: ChallengeTemplate) => void;
  activeCount?: number;
  completedCount?: number;
  onEditCustom?: (template: ChallengeTemplate) => void;
  onDeleteCustom?: (template: ChallengeTemplate) => void;
}

export function ChallengeCard({
  template,
  onSelect,
  activeCount = 0,
  completedCount = 0,
  onEditCustom,
  onDeleteCustom,
}: ChallengeCardProps) {
  const catMeta = CHALLENGE_CATEGORY_META[template.category];
  const diffMeta = CHALLENGE_DIFFICULTY_META[template.difficulty];
  const policyMeta = MISSED_DAY_POLICY_META[template.missedDayPolicy];

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      onClick={() => onSelect(template)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(template);
        }
      }}
      className={cn(
        "group relative flex h-full flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 text-left transition-all duration-150 cursor-pointer surface-sheen",
        "hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
        template.featured && "gradient-border"
      )}
    >
      {/* Subtle top-right color wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 rounded-t-2xl opacity-[0.09]"
        style={{
          background: `radial-gradient(90% 100% at 85% 0%, ${template.color}, transparent 75%)`,
        }}
      />

      <div className="relative space-y-3.5">
        {/* Top Row: Icon + Badges */}
        <div className="flex items-start justify-between gap-2">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10"
            style={{
              backgroundColor: `${template.color}22`,
              color: template.color,
            }}
          >
            <ChallengeIcon name={template.icon} className="h-5 w-5" />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1">
            {activeCount > 0 && (
              <Badge variant="success" className="text-[10px]">
                Active
              </Badge>
            )}
            {template.popular && !activeCount && (
              <Badge variant="accent" className="text-[10px] gap-1">
                <Flame className="h-2.5 w-2.5" />
                Popular
              </Badge>
            )}
            {template.recommended && !template.popular && !activeCount && (
              <Badge variant="outline" className="text-[10px] gap-1">
                <Sparkles className="h-2.5 w-2.5 text-[var(--accent)]" />
                Pick
              </Badge>
            )}
            {!template.isBuiltIn && onEditCustom && (
              <button
                type="button"
                aria-label={`Edit ${template.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onEditCustom(template);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-tertiary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
              </button>
            )}
            {!template.isBuiltIn && onDeleteCustom && (
              <button
                type="button"
                aria-label={`Delete ${template.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteCustom(template);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-tertiary)] hover:bg-red-500/10 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <div className="space-y-1">
          <h3 className="text-sm sm:text-[15px] font-semibold tracking-tight text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
            {template.name}
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
            {template.description}
          </p>
        </div>

        {/* Meta tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={diffMeta.badge} className="text-[10px]">
            {diffMeta.label}
          </Badge>
          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: catMeta.color }}
            />
            {catMeta.label}
          </span>
          {template.missedDayPolicy === "restart_day_1" && (
            <span className="inline-flex items-center gap-1 rounded-md border border-red-500/25 bg-red-500/10 px-1.5 py-0.5 text-[10px] text-red-400">
              <ShieldAlert className="h-2.5 w-2.5" />
              {policyMeta.shortLabel}
            </span>
          )}
        </div>
      </div>

      {/* Footer stats */}
      <div className="relative mt-4 pt-3 border-t border-[var(--border-subtle)]/80 flex items-center justify-between gap-2 text-[11px] text-[var(--text-tertiary)]">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {template.durationDays}d
          </span>
          <span className="inline-flex items-center gap-1">
            <ListChecks className="h-3 w-3" />
            {template.requirements.length} req
          </span>
          {completedCount > 0 && (
            <span className="text-[var(--success)]">{completedCount}x done</span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent)] transition-colors">
          View
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </motion.div>
  );
}
