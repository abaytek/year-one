"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import type { ResolvedActiveExperience } from "@/lib/experience/resolver";
import { AnnouncementBannerBar } from "./announcement-banner";
import { SnowCanvas } from "./snow-canvas";
import { SeasonalDecorations } from "./seasonal-decorations";
import { ConfettiBurst } from "./confetti-burst";

export function ExperienceOverlay() {
  const pathname = usePathname();
  const [exp, setExp] = React.useState<ResolvedActiveExperience | null>(null);
  const [confettiKey, setConfettiKey] = React.useState(0);

  const isAdmin = pathname.startsWith("/admin");
  const isLanding = pathname === "/";
  const scope = isLanding ? "landing" : "app";

  React.useEffect(() => {
    if (isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/experience?scope=${scope}`, { cache: "no-store" });
        const json = (await res.json()) as { ok?: boolean; experience?: ResolvedActiveExperience };
        if (!cancelled && json.ok && json.experience) {
          setExp(json.experience);
          // Optional one-shot holiday confetti when a campaign requests it (once per session)
          if (
            json.experience.activeCampaign?.enableConfetti &&
            json.experience.effects.confetti.enabled &&
            json.experience.effects.confetti.triggers.includes("holiday")
          ) {
            const flag = `yo_holiday_confetti_${json.experience.activeCampaign.id}`;
            if (!window.sessionStorage.getItem(flag)) {
              window.sessionStorage.setItem(flag, "1");
              setConfettiKey((k) => k + 1);
            }
          }
        }
      } catch {
        // Never disrupt user app if experience endpoint fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, scope]);

  if (isAdmin || !exp || exp.maintenanceActive) return null;

  return (
    <>
      <AnnouncementBannerBar banners={exp.activeBanners} />
      <SeasonalDecorations config={exp.effects.decorations} />
      <SnowCanvas config={exp.effects.snow} />
      <ConfettiBurst config={exp.effects.confetti} triggerKey={confettiKey} />
    </>
  );
}
