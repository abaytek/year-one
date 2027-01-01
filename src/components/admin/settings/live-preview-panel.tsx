"use client";

import * as React from "react";
import { Monitor, Moon, PartyPopper, Smartphone, Sun, Wrench } from "lucide-react";
import type { UnifiedExperienceSettings } from "@/lib/experience/types";
import { resolveActiveExperience } from "@/lib/experience/resolver";
import { SnowCanvas } from "@/components/experience/snow-canvas";
import { ConfettiBurst } from "@/components/experience/confetti-burst";
import { SeasonalDecorations } from "@/components/experience/seasonal-decorations";
import { AnnouncementBannerBar } from "@/components/experience/announcement-banner";
import { MaintenanceScreen } from "@/components/experience/maintenance-screen";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function LivePreviewPanel({
  settings,
  forceMaintenancePreview = false,
}: {
  settings: UnifiedExperienceSettings;
  forceMaintenancePreview?: boolean;
}) {
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");
  const [theme, setTheme] = React.useState<"dark" | "light">("dark");
  const [mode, setMode] = React.useState<"landing" | "app" | "maintenance">("landing");
  const [confettiKey, setConfettiKey] = React.useState(0);
  const [nowMs] = React.useState(() => Date.now());

  const showMaint = forceMaintenancePreview || mode === "maintenance";
  const scope = mode === "landing" ? "landing" : "app";
  const resolved = React.useMemo(
    () => resolveActiveExperience(settings, nowMs, scope),
    [settings, nowMs, scope]
  );

  // In preview, always show matching enabled banners even if draft/future-scheduled
  const previewBanners =
    resolved.activeBanners.length > 0
      ? resolved.activeBanners
      : settings.banners
          .filter((b) => b.enabled && (b.visibility === "all" || b.visibility === scope))
          .slice(0, 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold">Live Preview</span>
          <Badge variant="outline" className="text-[9px] font-mono border-[#8B5CF6]/40 text-[#c4b5fd]">
            Unpublished changes
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => setDevice("desktop")}
              aria-label="Desktop preview"
              className={cn(
                "rounded-md p-1.5 cursor-pointer",
                device === "desktop" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]" : "text-[var(--text-tertiary)]"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              aria-label="Mobile preview"
              className={cn(
                "rounded-md p-1.5 cursor-pointer",
                device === "mobile" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]" : "text-[var(--text-tertiary)]"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-label="Dark theme preview"
              className={cn(
                "rounded-md p-1.5 cursor-pointer",
                theme === "dark" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]" : "text-[var(--text-tertiary)]"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-label="Light theme preview"
              className={cn(
                "rounded-md p-1.5 cursor-pointer",
                theme === "light" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]" : "text-[var(--text-tertiary)]"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5 text-[10px]">
            {(["landing", "app", "maintenance"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-md px-2 py-1 capitalize cursor-pointer",
                  (showMaint ? "maintenance" : mode) === m
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium"
                    : "text-[var(--text-tertiary)]"
                )}
              >
                {m === "maintenance" ? <Wrench className="h-3 w-3 inline" /> : m}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-[11px]"
            onClick={() => setConfettiKey((k) => k + 1)}
            disabled={!resolved.effects.confetti.enabled}
          >
            <PartyPopper className="h-3 w-3" />
            Burst
          </Button>
        </div>
      </div>

      {/* Preview Frame */}
      <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-3 flex justify-center">
        <div
          className={cn(
            "relative overflow-hidden rounded-xl border border-[var(--border-subtle)] transition-all duration-200",
            device === "mobile" ? "w-[310px] min-h-[460px]" : "w-full min-h-[400px]",
            theme === "dark" ? "bg-[#040404] text-[#F5F5F7]" : "bg-[#F6F6F9] text-[#101014]"
          )}
        >
          {showMaint ? (
            <MaintenanceScreen config={settings.maintenance} appName={settings.appName} contained />
          ) : (
            <>
              {/* Background gradient preview */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: resolved.appearance.backgroundGradient,
                  opacity: (resolved.appearance.gradientIntensity ?? 35) / 100,
                }}
              />
              <SeasonalDecorations config={resolved.effects.decorations} contained />
              <SnowCanvas config={resolved.effects.snow} contained />
              <ConfettiBurst config={resolved.effects.confetti} triggerKey={confettiKey} contained />

              {/* Top Banner */}
              <div className="relative z-20">
                <AnnouncementBannerBar banners={previewBanners} previewMode />
              </div>

              {/* Simulated Workspace Shell */}
              <div className="relative z-10 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#629543]" />
                    <span className="text-xs font-bold tracking-[0.14em]">{settings.appName}</span>
                  </div>
                  {resolved.activeCampaign && (
                    <Badge variant="outline" className="text-[9px] border-amber-400/40 text-amber-300 bg-amber-500/10">
                      {resolved.activeCampaign.accentEmoji} {resolved.activeCampaign.name}
                    </Badge>
                  )}
                </div>

                <div
                  className="rounded-xl p-4 text-white space-y-1.5"
                  style={{ background: resolved.appearance.primaryGradient }}
                >
                  <p className="text-[10px] font-mono uppercase tracking-wider opacity-80">
                    {settings.tagline}
                  </p>
                  <h3 className="text-base font-semibold">Make Every Day Count.</h3>
                  <p className="text-[11px] opacity-85">
                    Live preview of your gradients, banners, snow, confetti, and seasonal decorations.
                  </p>
                </div>

                <div className={cn("grid gap-2.5", device === "mobile" ? "grid-cols-2" : "grid-cols-3")}>
                  {[
                    { label: "Active Goals", val: "4" },
                    { label: "Today Done", val: "5/6" },
                    { label: "Streak", val: "18d" },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className={cn(
                        "rounded-xl border p-3",
                        theme === "dark"
                          ? "bg-[#19191F]/90 border-white/10"
                          : "bg-white/90 border-black/10"
                      )}
                    >
                      <p className="text-[10px] opacity-60">{s.label}</p>
                      <p className="font-mono text-base font-semibold mt-0.5">{s.val}</p>
                    </div>
                  ))}
                </div>

                <div
                  className={cn(
                    "rounded-xl border p-3 space-y-2",
                    theme === "dark"
                      ? "bg-[#19191F]/80 border-white/10"
                      : "bg-white/85 border-black/10"
                  )}
                >
                  <div className="flex justify-between text-[10px] opacity-70">
                    <span>Weekly Consistency</span>
                    <span className="font-mono">86%</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/20 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: "86%",
                        background: resolved.appearance.secondaryGradient,
                      }}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {resolved.activeCampaign && (
        <p className="text-[11px] text-[var(--text-secondary)]">
          Active campaign: <strong className="text-[var(--text-primary)]">{resolved.activeCampaign.name}</strong>
        </p>
      )}
    </div>
  );
}
