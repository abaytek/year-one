"use client";

import * as React from "react";
import type { SnowEffectConfig } from "@/lib/experience/types";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftPhase: number;
  alpha: number;
  spin: number;
}

export function SnowCanvas({
  config,
  contained = false,
  className = "",
}: {
  config: SnowEffectConfig;
  contained?: boolean;
  className?: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (!config.enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const resize = () => {
      if (contained && canvas.parentElement) {
        canvas.width = canvas.parentElement.clientWidth || 320;
        canvas.height = canvas.parentElement.clientHeight || 240;
      } else {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    };
    resize();

    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const baseCount = contained
      ? Math.max(12, Math.round(config.intensity * 0.6))
      : Math.max(15, Math.round(config.intensity * 1.4));
    const count =
      isMobile && config.mobilePerformanceMode
        ? Math.min(40, Math.round(baseCount * 0.5))
        : Math.min(160, baseCount);

    const flakes: Flake[] = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.max(1, config.particleSize * (0.45 + Math.random() * 0.8)),
      vy: (0.4 + Math.random() * 0.8) * (config.speed * 0.45),
      vx: config.wind * 0.35 + (Math.random() - 0.5) * 0.3,
      driftPhase: Math.random() * Math.PI * 2,
      alpha: Math.min(1, Math.max(0.1, config.opacity * (0.45 + Math.random() * 0.55))),
      spin: Math.random() * Math.PI * 2,
    }));

    const startTs = performance.now();
    const maxMs = config.durationSeconds > 0 ? config.durationSeconds * 1000 : Infinity;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTs;
      if (elapsed > maxMs) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      const fadeOut =
        maxMs !== Infinity && elapsed > maxMs - 1500
          ? Math.max(0, (maxMs - elapsed) / 1500)
          : 1;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const isIce = config.style === "ice";

      for (const f of flakes) {
        f.driftPhase += 0.015;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.driftPhase) * 0.4;
        f.spin += 0.02;

        if (f.y > canvas.height + 10) {
          f.y = -10;
          f.x = Math.random() * canvas.width;
        }
        if (f.x > canvas.width + 10) f.x = -10;
        if (f.x < -10) f.x = canvas.width + 10;

        ctx.save();
        ctx.globalAlpha = f.alpha * fadeOut;
        if (isIce) {
          ctx.translate(f.x, f.y);
          ctx.rotate(f.spin);
          ctx.fillStyle = "#BAE6FD";
          ctx.beginPath();
          ctx.moveTo(0, -f.r * 1.3);
          ctx.lineTo(f.r * 0.85, 0);
          ctx.lineTo(0, f.r * 1.3);
          ctx.lineTo(-f.r * 0.85, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [config, contained]);

  if (!config.enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        contained
          ? `pointer-events-none absolute inset-0 z-20 ${className}`
          : `pointer-events-none fixed inset-0 z-40 ${className}`
      }
    />
  );
}
