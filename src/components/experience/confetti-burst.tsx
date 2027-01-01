"use client";

import * as React from "react";
import type { ConfettiEffectConfig } from "@/lib/experience/types";

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
}

/**
 * Discrete confetti burst — runs ONLY when `triggerKey` increments (>0).
 * Never runs continuously. Respects `prefers-reduced-motion`.
 */
export function ConfettiBurst({
  config,
  triggerKey,
  contained = false,
}: {
  config: ConfettiEffectConfig;
  triggerKey: number;
  contained?: boolean;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (!config.enabled || triggerKey <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const W = contained && canvas.parentElement ? canvas.parentElement.clientWidth || 320 : window.innerWidth;
    const H = contained && canvas.parentElement ? canvas.parentElement.clientHeight || 240 : window.innerHeight;
    canvas.width = W;
    canvas.height = H;

    const mult = config.intensity === "subtle" ? 0.6 : config.intensity === "festive" ? 1.35 : 1;
    const count = Math.min(240, Math.round(config.particleCount * mult));
    const palette = config.palette.length > 0 ? config.palette : ["#4748CF", "#8B5CF6", "#629543", "#F59E0B"];

    const pieces: Piece[] = Array.from({ length: count }, () => ({
      x: W * (0.25 + Math.random() * 0.5),
      y: H * (contained ? 0.35 : 0.2),
      vx: (Math.random() - 0.5) * (contained ? 9 : 14),
      vy: -(4 + Math.random() * (contained ? 6 : 10)),
      w: 5 + Math.random() * 6,
      h: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));

    const start = performance.now();
    const duration = Math.max(800, config.durationMs);
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - start;
      if (elapsed > duration) {
        ctx.clearRect(0, 0, W, H);
        return;
      }
      const alpha = elapsed > duration * 0.7 ? Math.max(0, (duration - elapsed) / (duration * 0.3)) : 1;
      ctx.clearRect(0, 0, W, H);

      for (const p of pieces) {
        p.vy += 0.24;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, W, H);
    };
  }, [config, triggerKey, contained]);

  if (!config.enabled || triggerKey <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        contained
          ? "pointer-events-none absolute inset-0 z-30"
          : "pointer-events-none fixed inset-0 z-50"
      }
    />
  );
}
