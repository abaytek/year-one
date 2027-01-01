"use client";

import * as React from "react";
import { motion, useReducedMotion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShowcaseSlide {
  src: string;
  label: string;
  subtitle: string;
  alt: string;
}

const SLIDES: ShowcaseSlide[] = [
  {
    src: "/images/overview.png",
    label: "Overview",
    subtitle: "Goals, momentum, streaks & daily focus at a glance",
    alt: "YEAR ONE Overview Dashboard",
  },
  {
    src: "/images/daily_tracker.png",
    label: "Daily Tracker",
    subtitle: "Drag-and-drop task canvas with instant progress sync",
    alt: "YEAR ONE Daily Tracker & Task Canvas",
  },
  {
    src: "/images/my_goals.png",
    label: "My Goals",
    subtitle: "Flexible goal types, milestones & dynamic progress bars",
    alt: "YEAR ONE Goals & Milestones",
  },
  {
    src: "/images/habit.png",
    label: "Habits & Challenges",
    subtitle: "Streaks, challenges & consistent daily check-ins",
    alt: "YEAR ONE Habit Tracker & Challenges",
  },
];

export function HeroShowcaseCarousel() {
  const prefersReduced = useReducedMotion();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [dragOffset, setDragOffset] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const count = SLIDES.length;

  const goTo = React.useCallback(
    (idx: number) => {
      setActiveIndex(((idx % count) + count) % count);
    },
    [count]
  );

  const next = React.useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const prev = React.useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragOffset(0);
    const threshold = 55;
    if (info.offset.x < -threshold || info.velocity.x < -380) {
      next();
    } else if (info.offset.x > threshold || info.velocity.x > 380) {
      prev();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft") prev();
  };

  return (
    <div
      id="preview"
      className="mt-16 lg:mt-20 space-y-6 focus:outline-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="YEAR ONE workspace showcase carousel"
    >
      {/* Top tab pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {SLIDES.map((s, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={s.src}
              type="button"
              onClick={() => goTo(idx)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer border",
                active
                  ? "border-[#8B5CF6]/55 bg-[#8B5CF6]/15 text-[var(--text-primary)] shadow-sm"
                  : "border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              )}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Peek / Swipe Track */}
      <div ref={containerRef} className="relative overflow-x-clip py-3 mx-auto max-w-6xl">
        {/* Subtle right-edge fade inviting swipe/click to peek next */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 z-20 w-16 md:w-28 bg-[linear-gradient(90deg,transparent_0%,var(--bg-primary)_96%)]"
        />

        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDrag={(_e, info) => setDragOffset(info.offset.x)}
          onDragEnd={handleDragEnd}
          animate={{ x: 0 }}
          className="relative flex items-start cursor-grab active:cursor-grabbing select-none touch-pan-y pt-2"
        >
          {SLIDES.map((slide, idx) => {
            // Circular relative position: 0 = active, 1 = next (peeking right), count-1 = prev (off left)
            const rel = ((idx - activeIndex) % count + count) % count;
            const isActive = rel === 0;
            const isNext = rel === 1;
            const isPrev = rel === count - 1;

            // Compute horizontal offset (%) so the next card naturally peeks in on the right
            const targetX = isActive
              ? 0
              : isNext
                ? 88
                : isPrev
                  ? -96
                  : 185;

            const scale = isActive ? 1 : 0.92;
            const opacity = isActive ? 1 : isNext ? 0.62 : 0;
            const zIndex = isActive ? 10 : isNext ? 5 : 1;

            return (
              <motion.div
                key={slide.src}
                initial={false}
                animate={{
                  x: `calc(${targetX}% + ${isActive || isNext ? dragOffset * (isActive ? 0.45 : 0.35) : 0}px)`,
                  scale,
                  opacity,
                }}
                transition={
                  prefersReduced
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 280, damping: 32, mass: 0.85 }
                }
                style={{ zIndex }}
                onClick={() => {
                  if (isNext) next();
                  else if (isPrev) prev();
                }}
                className={cn(
                  "w-[88%] sm:w-[84%] lg:w-[82%] shrink-0 rounded-2xl sm:rounded-3xl border border-white/12 bg-[var(--bg-card)] shadow-[0_32px_90px_-30px_rgba(25,25,182,0.5)] overflow-hidden",
                  isActive
                    ? "relative gradient-border"
                    : "absolute left-0 top-1/2 -translate-y-1/2",
                  isNext && "cursor-pointer hover:opacity-85 transition-opacity"
                )}
              >
                {/* Minimal browser chrome header */}
                <div className="flex items-center justify-between px-3.5 sm:px-4 py-2 sm:py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/90">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-tertiary)] truncate px-2">
                    YEAR ONE · {slide.label}
                  </span>
                  <span className="text-[10px] font-mono text-[#a78bfa]">
                    {idx + 1}/{count}
                  </span>
                </div>

                {/* Actual Screenshot */}
                <div className="relative bg-[var(--bg-primary)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.src}
                    alt={slide.alt}
                    draggable={false}
                    className="w-full h-auto block object-cover object-top"
                  />
                </div>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Left / Right desktop quick buttons */}
        <button
          type="button"
          onClick={prev}
          aria-label="Previous screenshot"
          className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[var(--bg-card)]/90 backdrop-blur-md text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shadow-lg cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label="Next screenshot"
          className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-30 h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[var(--bg-card)]/90 backdrop-blur-md text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shadow-lg cursor-pointer transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Caption + Dots */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 max-w-5xl mx-auto px-2">
        <p className="text-xs text-[var(--text-secondary)] text-center sm:text-left">
          <span className="font-semibold text-[var(--text-primary)]">
            {SLIDES[activeIndex].label}:
          </span>{" "}
          {SLIDES[activeIndex].subtitle}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                aria-label={`Show ${s.label}`}
                onClick={() => goTo(idx)}
                className={cn(
                  "h-1.5 rounded-full transition-all cursor-pointer",
                  idx === activeIndex
                    ? "w-6 bg-[linear-gradient(90deg,#4748CF,#8B5CF6)]"
                    : "w-1.5 bg-[var(--border-strong)] hover:bg-[var(--text-tertiary)]"
                )}
              />
            ))}
          </div>
          <span className="text-[10px] font-mono text-[var(--text-tertiary)] hidden sm:inline">
            Swipe or click next
          </span>
        </div>
      </div>
    </div>
  );
}
