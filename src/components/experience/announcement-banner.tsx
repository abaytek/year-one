"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Bell, Gift, Megaphone, Sparkles, Wrench, X } from "lucide-react";
import type { AnnouncementBannerConfig, BannerType } from "@/lib/experience/types";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<BannerType, React.ElementType> = {
  general: Megaphone,
  holiday: Sparkles,
  feature: Bell,
  maintenance: Wrench,
  community: Gift,
  promotional: Sparkles,
};

function dismissalKey(banner: AnnouncementBannerConfig): string {
  return `yo_banner_dismissed_${banner.id}_${banner.updatedAt || "v1"}`;
}

export function AnnouncementBannerBar({
  banners,
  previewMode = false,
}: {
  banners: AnnouncementBannerConfig[];
  previewMode?: boolean;
}) {
  const [dismissedKeys, setDismissedKeys] = React.useState<string[]>([]);

  const isStoredDismissed = React.useCallback(
    (b: AnnouncementBannerConfig) => {
      if (previewMode || typeof window === "undefined") return false;
      try {
        return window.localStorage.getItem(dismissalKey(b)) === "1";
      } catch {
        return false;
      }
    },
    [previewMode]
  );

  const dismiss = (banner: AnnouncementBannerConfig) => {
    const key = dismissalKey(banner);
    setDismissedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    if (!previewMode && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(key, "1");
      } catch {
        // Ignore storage errors
      }
    }
  };

  const visible = banners.filter((b) => {
    const key = dismissalKey(b);
    if (dismissedKeys.includes(key)) return false;
    if (isStoredDismissed(b)) return false;
    return true;
  });

  if (visible.length === 0) return null;

  const stripBanners = visible.filter((b) => b.placement !== "floating_bottom");
  const floatingBanners = visible.filter((b) => b.placement === "floating_bottom");

  return (
    <>
      {stripBanners.length > 0 && (
        <div className={cn("space-y-0", !previewMode && "relative z-40")}>
          {stripBanners.map((banner) => {
            const Icon = TYPE_ICON[banner.type] ?? Megaphone;
            const isExternal = /^https?:\/\//i.test(banner.ctaUrl || "");
            return (
              <div
                key={banner.id}
                role="status"
                style={{
                  backgroundImage: banner.backgroundImage
                    ? `linear-gradient(90deg, rgba(10,10,18,0.82), rgba(10,10,18,0.7)), url(${banner.backgroundImage})`
                    : banner.gradient ||
                      "linear-gradient(90deg, #1919B6 0%, #4748CF 55%, #8B5CF6 100%)",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  color: banner.textColor || "#FFFFFF",
                }}
                className="relative px-3.5 py-2 text-xs border-b border-white/15"
              >
                <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 pr-7 text-center">
                  {banner.badgeText && (
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider">
                      {banner.badgeText}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {banner.title}
                  </span>
                  {banner.description && (
                    <span className="opacity-90 hidden sm:inline">{banner.description}</span>
                  )}
                  {banner.ctaText && banner.ctaUrl &&
                    (isExternal ? (
                      <a
                        href={banner.ctaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-white/20 hover:bg-white/30 px-2.5 py-0.5 text-[11px] font-semibold transition-colors"
                      >
                        {banner.ctaText}
                        <ArrowRight className="h-3 w-3" />
                      </a>
                    ) : (
                      <Link
                        href={banner.ctaUrl}
                        className="inline-flex items-center gap-1 rounded-full bg-white/20 hover:bg-white/30 px-2.5 py-0.5 text-[11px] font-semibold transition-colors"
                      >
                        {banner.ctaText}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ))}
                </div>

                {banner.dismissible && (
                  <button
                    type="button"
                    onClick={() => dismiss(banner)}
                    aria-label="Dismiss announcement"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 opacity-75 hover:opacity-100 hover:bg-white/15 transition-opacity cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {floatingBanners.map((banner) => {
        const Icon = TYPE_ICON[banner.type] ?? Sparkles;
        const isExternal = /^https?:\/\//i.test(banner.ctaUrl || "");
        return (
          <div
            key={banner.id}
            role="status"
            style={{
              backgroundImage: banner.backgroundImage
                ? `linear-gradient(135deg, rgba(10,10,18,0.88), rgba(10,10,18,0.72)), url(${banner.backgroundImage})`
                : banner.gradient ||
                  "linear-gradient(135deg, #1919B6 0%, #4748CF 55%, #8B5CF6 100%)",
              backgroundSize: "cover",
              backgroundPosition: "center",
              color: banner.textColor || "#FFFFFF",
            }}
            className={cn(
              "rounded-2xl border border-white/20 shadow-2xl p-4 space-y-2",
              previewMode
                ? "absolute right-3 bottom-3 z-30 w-[235px]"
                : "fixed right-4 bottom-20 lg:bottom-5 z-40 w-[300px] max-w-[calc(100vw-2rem)]"
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {banner.badgeText && (
                  <span className="rounded-full bg-white/22 px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider">
                    {banner.badgeText}
                  </span>
                )}
                <Icon className="h-3.5 w-3.5 shrink-0" />
              </div>
              {banner.dismissible && (
                <button
                  type="button"
                  onClick={() => dismiss(banner)}
                  aria-label="Dismiss promo"
                  className="rounded-md p-0.5 opacity-75 hover:opacity-100 hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="text-xs font-semibold leading-snug">{banner.title}</p>
            {banner.description && (
              <p className="text-[11px] opacity-90 leading-relaxed">{banner.description}</p>
            )}
            {banner.ctaText && banner.ctaUrl &&
              (isExternal ? (
                <a
                  href={banner.ctaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/22 hover:bg-white/32 px-3 py-1.5 text-[11px] font-semibold transition-colors"
                >
                  {banner.ctaText}
                  <ArrowRight className="h-3 w-3" />
                </a>
              ) : (
                <Link
                  href={banner.ctaUrl}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/22 hover:bg-white/32 px-3 py-1.5 text-[11px] font-semibold transition-colors"
                >
                  {banner.ctaText}
                  <ArrowRight className="h-3 w-3" />
                </Link>
              ))}
          </div>
        );
      })}
    </>
  );
}
