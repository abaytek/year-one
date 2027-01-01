"use client";

import * as React from "react";
import type { DecorationsConfig } from "@/lib/experience/types";

export function SeasonalDecorations({
  config,
  contained = false,
}: {
  config: DecorationsConfig;
  contained?: boolean;
}) {
  const hasAny =
    config.holidayIcons ||
    config.floatingDecorations ||
    config.decorativeCorners ||
    config.seasonalPattern !== "none";

  if (!hasAny) return null;

  const posClass = contained ? "absolute inset-0" : "fixed inset-0";
  const emoji = config.accentEmoji || "✨";

  return (
    <div aria-hidden="true" className={`pointer-events-none z-10 overflow-hidden ${posClass}`}>
      {/* Subtle geometric/seasonal background pattern */}
      {config.seasonalPattern === "stars" && (
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle, #FBBF24 1px, transparent 1px), radial-gradient(circle, #A78BFA 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            backgroundPosition: "0 0, 24px 24px",
          }}
        />
      )}
      {config.seasonalPattern === "sparkles" && (
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(circle, #8B5CF6 1.2px, transparent 1.2px), radial-gradient(circle, #F5F5F7 0.9px, transparent 0.9px)",
            backgroundSize: "56px 56px",
            backgroundPosition: "0 0, 28px 28px",
          }}
        />
      )}
      {config.seasonalPattern === "flakes" && (
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(circle, #BAE6FD 1.5px, transparent 1.5px)",
            backgroundSize: "60px 60px",
          }}
        />
      )}
      {config.seasonalPattern === "geometric" && (
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(45deg, #8B5CF6 1px, transparent 1px), linear-gradient(-45deg, #629543 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      )}

      {/* Subtle corner accents */}
      {config.decorativeCorners && (
        <>
          <div className="absolute -top-12 -left-12 h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.22),transparent_70%)]" />
          <div className="absolute -top-12 -right-12 h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.18),transparent_70%)]" />
        </>
      )}

      {/* Restrained holiday corner icons */}
      {(config.holidayIcons || config.floatingDecorations) && (
        <>
          <span className="absolute top-3 left-3 text-base opacity-35 select-none">{emoji}</span>
          <span className="absolute top-3 right-3 text-base opacity-35 select-none">{emoji}</span>
        </>
      )}
    </div>
  );
}
