"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Share2, Sparkles, X, ArrowRight } from "lucide-react";
import {
  RARITY_META,
  type AchievementDefinition,
  type UserAchievement,
} from "@/lib/achievements/definitions";
import { AchievementBadge } from "./achievement-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDisplayDate } from "@/lib/utils";

interface CelebrationModalProps {
  item: { def: AchievementDefinition; record: UserAchievement } | null;
  remainingCount: number;
  onClose: () => void;
  onShare: (item: { def: AchievementDefinition; record: UserAchievement }) => void;
}

export function CelebrationModal({
  item,
  remainingCount,
  onClose,
  onShare,
}: CelebrationModalProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {item && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Achievement unlocked: ${item.def.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 18 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-7 text-center shadow-2xl overflow-hidden"
          >
            {/* Subtle top glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.34),transparent_70%)]"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close celebration"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10 flex flex-col items-center space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/12 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#c4b5fd]">
                <Sparkles className="h-3 w-3" />
                Achievement Unlocked
              </div>

              <motion.div
                initial={prefersReduced ? undefined : { scale: 0.65, rotate: -10 }}
                animate={prefersReduced ? undefined : { scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 18, delay: 0.08 }}
                className="py-1"
              >
                <AchievementBadge
                  icon={item.def.icon}
                  theme={item.def.theme}
                  rarity={item.def.rarity}
                  size="xl"
                  glow
                />
              </motion.div>

              <div className="space-y-1.5">
                <Badge
                  variant="outline"
                  className={RARITY_META[item.def.rarity].badgeClass}
                >
                  {RARITY_META[item.def.rarity].label}
                </Badge>
                <h2 className="text-xl font-semibold tracking-tight pt-1">
                  {item.def.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">
                  {item.def.description}
                </p>
                <p className="text-[11px] font-mono text-[var(--text-tertiary)] pt-1">
                  Unlocked {formatDisplayDate(item.record.unlockedAt.slice(0, 10))}
                </p>
              </div>

              <div className="flex w-full flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => onShare(item)}
                >
                  <Share2 className="h-4 w-4" />
                  Share Achievement
                </Button>
                <Button
                  asChild
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={onClose}
                >
                  <Link href="/achievements">
                    View Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>

              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-[11px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  +{remainingCount} more unlocked — view next
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
