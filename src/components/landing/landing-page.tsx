"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  Target,
  CheckSquare,
  Flame,
  BarChart3,
  Flag,
  BookOpen,
  CalendarDays,
  SlidersHorizontal,
  ChevronDown,
  Menu,
  X,
  Sun,
  Moon,
  HeartHandshake,
  Trophy,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { HeroShowcaseCarousel } from "@/components/landing/hero-showcase-carousel";
import { applyThemeClass } from "@/components/providers/auth-provider";
import { BUILT_IN_CHALLENGE_TEMPLATES, CHALLENGE_DIFFICULTY_META } from "@/lib/challenges/templates";
import { ChallengeIcon } from "@/components/challenges/challenge-icon";
import {
  HERO_HEADLINE_VARIANTS,
  resolveHeroVariant,
  trackEvent,
  type HeroHeadlineVariant,
} from "@/lib/analytics/events";
import { cn } from "@/lib/utils";

const PROBLEMS = [
  "You set meaningful goals — then life gets busy and you lose track.",
  "You start a good habit, miss a couple of days, and feel like giving up.",
  "You work hard every week but rarely stop to see how far you've actually come.",
];

const FEATURES = [
  {
    icon: Target,
    title: "Goal Planning",
    description:
      "Turn big ambitions into clear targets, steps, and dates — whether it's reading, fitness, savings, or a simple yes/no goal.",
  },
  {
    icon: CheckSquare,
    title: "Daily Habits & Tasks",
    description:
      "Focus on what matters today with one-tap habit check-ins, repeating routines, and a calm daily task board.",
  },
  {
    icon: Flame,
    title: "Consistency Tracking",
    description:
      "See your whole year fill in square by square — with rest days built in so healthy breaks never feel like failure.",
  },
  {
    icon: Trophy,
    title: "Structured Challenges",
    description:
      "Follow proven templates like 30-Day Reading or 75 Hard, or build your own challenge with rules that fit you.",
  },
  {
    icon: Flag,
    title: "Milestones & Wins",
    description:
      "Break intimidating goals into doable steps and earn shareable cards when you reach meaningful milestones.",
  },
  {
    icon: BarChart3,
    title: "Clear Progress & Reviews",
    description:
      "Spot steady trends over weeks and months, then take 60 seconds each week to reflect and reset.",
  },
  {
    icon: BookOpen,
    title: "Private Journal",
    description:
      "Write down wins, lessons, and tomorrow's plan on calm notebook-style paper — ready to read or export anytime.",
  },
  {
    icon: CalendarDays,
    title: "One Unified Calendar",
    description:
      "See tasks, habits, and deadlines by day, week, or month, and reschedule effortlessly when plans shift.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Set your goals",
    description: "Choose what you want to improve — big or small, work or personal.",
  },
  {
    number: "02",
    title: "Take small daily actions",
    description: "Build simple habits and organize a calm plan for today.",
  },
  {
    number: "03",
    title: "See your progress",
    description: "Stay consistent, return easily after breaks, and celebrate your growth.",
  },
];

// Illustrative 28-day rhythm demonstrating missed days + supportive comeback (not user data)
const RHYTHM_EXAMPLE: Array<0 | 1 | 2 | 3 | 4 | "rest"> = [
  2, 3, 4, 2, 3, "rest", 3,
  2, 1, 0, 0, 2, 3, 4,
  3, 4, 3, 2, "rest", 0, 2,
  3, 3, 4, 4, 3, 4, 4,
];

const SHOWCASE_CHALLENGES = BUILT_IN_CHALLENGE_TEMPLATES.filter((t) =>
  ["tpl-30-reading", "tpl-30-discipline", "tpl-75-soft", "tpl-21-morning"].includes(t.id)
);

const FAQS = [
  {
    q: "Is Year One free to use?",
    a: "Yes. Creating an account and using goals, habits, daily tasks, challenges, journaling, and progress tracking is free.",
  },
  {
    q: "What happens if I miss a day?",
    a: "Nothing breaks permanently. Rest days protect planned breaks, and when you miss unplanned days, Year One welcomes you back with a simple next step — never guilt.",
  },
  {
    q: "Can I create my own habits and track multiple goals?",
    a: "Yes. You start with a clean slate and can create as many custom goals, habits, labels, and daily tasks as you need.",
  },
  {
    q: "Can I join challenges and share my achievements?",
    a: "Yes. Pick from built-in challenges like 30-Day Reading or 75 Hard, or create your own. Completed milestones unlock shareable achievement cards.",
  },
  {
    q: "Is my personal information private?",
    a: "Yes. Your goals, habits, tasks, and journal entries belong strictly to your account and stay private unless you explicitly turn on a public profile.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. Year One is built for phones, tablets, and desktops — and can be installed directly to your home screen as an app.",
  },
  {
    q: "Can I download or delete my data?",
    a: "Yes. Anytime in Settings, you can download a full copy of your data or permanently delete your account.",
  },
];

const REVEAL_VIEWPORT = { once: true, amount: 0.18 } as const;
const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function LandingPage() {
  const [mobileMenu, setMobileMenu] = React.useState(false);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [light, setLight] = React.useState(false);
  const [variant, setVariant] = React.useState<HeroHeadlineVariant>("a");

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string
  ) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    setMobileMenu(false);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  };

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = resolveHeroVariant(params.get("hv"));
    window.queueMicrotask(() => {
      setVariant(v);
      setLight(document.documentElement.classList.contains("light"));
    });
    trackEvent("landing_view", { variant: v });
  }, []);

  const toggleTheme = () => {
    const next = !light;
    setLight(next);
    applyThemeClass(next ? "light" : "dark");
  };

  const heroHeadline = HERO_HEADLINE_VARIANTS[variant];

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-x-hidden">
      {/* Minimal Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/88 backdrop-blur-md">
        {/* Whisper-thin reading scroll progress bar */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[linear-gradient(90deg,#1919B6_0%,#4748CF_50%,#8B5CF6_100%)] pointer-events-none"
        />
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[var(--text-secondary)]">
            <a href="#features" onClick={(e) => handleAnchorClick(e, "features")} className="hover:text-[var(--text-primary)] transition-colors">
              Features
            </a>
            <a href="#how-it-works" onClick={(e) => handleAnchorClick(e, "how-it-works")} className="hover:text-[var(--text-primary)] transition-colors">
              How it works
            </a>
            <a href="#challenges" onClick={(e) => handleAnchorClick(e, "challenges")} className="hover:text-[var(--text-primary)] transition-colors">
              Challenges
            </a>
            <a href="#faq" onClick={(e) => handleAnchorClick(e, "faq")} className="hover:text-[var(--text-primary)] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              {light ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
            <Button
              asChild
              size="sm"
              onClick={() => trackEvent("landing_cta_click", { variant, placement: "nav" })}
            >
              <Link href="/signup">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <button
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            onClick={() => setMobileMenu((v) => !v)}
            aria-label="Toggle navigation"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenu && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: REVEAL_EASE }}
              className="md:hidden overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4"
            >
              <div className="py-4 space-y-3">
                <div className="flex flex-col space-y-3 text-sm text-[var(--text-secondary)]">
                  <a href="#features" onClick={(e) => handleAnchorClick(e, "features")}>Features</a>
                  <a href="#how-it-works" onClick={(e) => handleAnchorClick(e, "how-it-works")}>How it works</a>
                  <a href="#challenges" onClick={(e) => handleAnchorClick(e, "challenges")}>Challenges</a>
                  <a href="#faq" onClick={(e) => handleAnchorClick(e, "faq")}>FAQ</a>
                </div>
                <div className="flex gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <Button asChild variant="secondary" size="sm" className="flex-1">
                    <Link href="/login">Log in</Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1">
                    <Link href="/signup">Get Started</Link>
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
        <div
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[540px] w-[900px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(71,72,207,0.2)_0%,rgba(139,92,246,0.09)_40%,transparent_72%)] blur-2xl"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 pb-14 lg:pt-24 lg:pb-20 relative">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="mx-auto max-w-2xl text-center space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
              Become better, one day at a time · Free
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-gradient">
              {heroHeadline}
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl mx-auto">
              Build better habits, organize your days, and track the progress that turns
              small actions into meaningful change.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => trackEvent("landing_cta_click", { variant, placement: "hero" })}
              >
                <Link href="/signup">
                  Start Your Journey — It&apos;s Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
                <a href="#how-it-works" onClick={(e) => handleAnchorClick(e, "how-it-works")}>
                  Explore the Experience
                </a>
              </Button>
            </div>
          </motion.div>

          {/* Real Product Screenshots */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
          >
            <HeroShowcaseCarousel />
          </motion.div>
        </div>
      </section>

      {/* Empathetic Transformation */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.45, ease: REVEAL_EASE }}
            className="lg:col-span-5 space-y-3"
          >
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
              Why it helps
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
              Sound familiar?
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Most people don&apos;t lack ambition — they just need one calm place that
              turns big intentions into simple daily follow-through.
            </p>
          </motion.div>
          <div className="lg:col-span-7 space-y-3">
            {PROBLEMS.map((line, idx) => (
              <motion.div
                key={line}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.4, delay: idx * 0.08, ease: REVEAL_EASE }}
                className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5 text-sm text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
              >
                <HeartHandshake className="h-4 w-4 text-[var(--accent)] shrink-0 mt-1" />
                <span>{line}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works (3 Steps) */}
      <section
        id="how-it-works"
        className="border-y border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.45, ease: REVEAL_EASE }}
            className="max-w-xl space-y-2 mb-10"
          >
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--success)]">
              How it works
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
              Three calm steps to real momentum.
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STEPS.map((s, idx) => (
              <motion.div
                key={s.number}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.45, delay: idx * 0.09, ease: REVEAL_EASE }}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 space-y-3 card-gradient-blue hover:-translate-y-0.5 hover:border-[var(--border-strong)] transition-all duration-200"
              >
                <span className="font-mono text-xs font-semibold text-gradient-brand">
                  {s.number}
                </span>
                <h3 className="text-base font-semibold">{s.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {s.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.45, ease: REVEAL_EASE }}
          className="max-w-xl space-y-2 mb-10"
        >
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
            What&apos;s inside
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
            Simple on day one. Ready as you grow.
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Everything connects cleanly so planning, checking in, and looking back feel effortless.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.4, delay: (idx % 4) * 0.06, ease: REVEAL_EASE }}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3 hover:border-[var(--border-strong)] hover:-translate-y-0.5 transition-all duration-200 surface-sheen"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold">{feat.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {feat.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Signature Differentiator: Consistency Engine */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.45, ease: REVEAL_EASE }}
              className="lg:col-span-6 space-y-4"
            >
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
                <RotateCcw className="h-3.5 w-3.5" />
                Consistency Engine
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient leading-tight">
                Progress Isn&apos;t About Never Missing a Day. It&apos;s About Coming Back.
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Other apps punish you with harsh red zeros the moment life gets in the way.
                Year One protects planned rest days, welcomes you back warmly after a break,
                and celebrates every comeback.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
                  Rest-day protection
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
                  Your own daily pace
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.5, ease: REVEAL_EASE }}
              className="lg:col-span-6"
            >
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-4 gradient-border">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Sample 4-week rhythm</span>
                  <span className="text-[var(--text-tertiary)]">Illustrative pattern</span>
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {RHYTHM_EXAMPLE.map((lvl, idx) => (
                    <motion.div
                      key={idx}
                      aria-hidden="true"
                      initial={{ opacity: 0, scale: 0.6 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={REVEAL_VIEWPORT}
                      transition={{
                        duration: 0.28,
                        delay: idx * 0.018,
                        ease: REVEAL_EASE,
                      }}
                      className={cn(
                        "aspect-square rounded-lg border transition-transform hover:scale-105",
                        lvl === "rest"
                          ? "border-amber-500/35 bg-amber-500/15"
                          : "border-transparent"
                      )}
                      style={
                        lvl === "rest"
                          ? undefined
                          : { backgroundColor: `var(--heat-${lvl})` }
                      }
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/40 border border-amber-500/50" />
                    Rest day (streak safe)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[var(--heat-4)]" />
                    Strong return after break
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Real Built-in Challenges Showcase */}
      <section id="challenges" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.45, ease: REVEAL_EASE }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
        >
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
              Challenges
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
              Stay motivated with guided challenges.
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Pick a ready-made challenge or build your own — with clear daily rules and progress tracking.
            </p>
          </div>
          <Button asChild variant="secondary" size="sm" className="self-start sm:self-auto">
            <Link href="/signup">
              Try a Challenge
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SHOWCASE_CHALLENGES.map((tpl, idx) => {
            const diff = CHALLENGE_DIFFICULTY_META[tpl.difficulty];
            return (
              <motion.div
                key={tpl.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.4, delay: idx * 0.07, ease: REVEAL_EASE }}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3 hover:border-[var(--border-strong)] hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${tpl.color}22`, color: tpl.color }}
                  >
                    <ChallengeIcon name={tpl.icon} className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
                    {tpl.durationDays} days
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">{tpl.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {tpl.description}
                  </p>
                </div>
                <p className="text-[11px] font-medium text-[var(--text-tertiary)]">
                  {diff.label} · {tpl.requirements.length} daily steps
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-16 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.45, ease: REVEAL_EASE }}
          className="text-center space-y-2 mb-10"
        >
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">FAQ</p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
            Common questions
          </h2>
        </motion.div>

        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between py-4 text-left text-sm font-medium hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: REVEAL_EASE }}
                      className="overflow-hidden"
                    >
                      <p className="pb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final Conversion CTA */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.985 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.5, ease: REVEAL_EASE }}
          className="rounded-3xl border border-[var(--border-subtle)] card-gradient-brand gradient-border px-6 py-16 text-center space-y-5"
        >
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
            Your Next Chapter Starts With One Small Step.
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-md mx-auto">
            Set your first goal, build a simple routine, and watch your progress add up — completely free.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Button
              asChild
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => trackEvent("landing_cta_click", { variant, placement: "footer" })}
            >
              <Link href="/signup">
                Create Your Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)]">
        <div className="mx-auto flex flex-col sm:flex-row max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-8 text-xs text-[var(--text-tertiary)]">
          <BrandLogo size="sm" />
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" onClick={(e) => handleAnchorClick(e, "features")} className="hover:text-[var(--text-primary)]">Features</a>
            <a href="#how-it-works" onClick={(e) => handleAnchorClick(e, "how-it-works")} className="hover:text-[var(--text-primary)]">How it works</a>
            <a href="#challenges" onClick={(e) => handleAnchorClick(e, "challenges")} className="hover:text-[var(--text-primary)]">Challenges</a>
            <a href="#faq" onClick={(e) => handleAnchorClick(e, "faq")} className="hover:text-[var(--text-primary)]">FAQ</a>
            <Link href="/login" className="hover:text-[var(--text-primary)]">Log in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
