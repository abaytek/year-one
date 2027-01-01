"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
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
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { HeroShowcaseCarousel } from "@/components/landing/hero-showcase-carousel";
import { applyThemeClass } from "@/components/providers/auth-provider";

const FEATURES = [
  {
    icon: Target,
    title: "Goal Management",
    description:
      "Numeric, percentage, binary, counter, financial, project-based, or custom goals built around your own ambitions.",
  },
  {
    icon: CheckSquare,
    title: "Daily Execution",
    description:
      "Schedule activities, link them to goals, repeat routines, and save reusable templates for effortless planning.",
  },
  {
    icon: Flame,
    title: "Contribution Heatmap",
    description:
      "A full-year activity graph with smooth gradient intensity levels, filters, tooltips, and rest-day protection.",
  },
  {
    icon: BarChart3,
    title: "Clear Analytics",
    description:
      "Spot consistency trends, completion rates, and goal progress with filters by date range, goal, or category.",
  },
  {
    icon: Flag,
    title: "Milestones",
    description:
      "Break big targets into focused checkpoints that keep momentum visible from week to week.",
  },
  {
    icon: BookOpen,
    title: "Reflective Journal",
    description:
      "Capture achievements, lessons learned, free writing, and tomorrow's priorities in one calm space.",
  },
  {
    icon: CalendarDays,
    title: "Unified Calendar",
    description:
      "Switch smoothly between month, week, and day views with accessible rescheduling.",
  },
  {
    icon: SlidersHorizontal,
    title: "Fully Yours",
    description:
      "Customize categories, widgets, scoring thresholds, themes, week start day, and timezone anytime.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Set your goals",
    description: "Create the exact goals you care about—no forced categories or templates.",
  },
  {
    number: "02",
    title: "Plan your days",
    description: "Break big outcomes into simple daily activities and repeating habits.",
  },
  {
    number: "03",
    title: "Track consistency",
    description: "Check off actions in one click and watch your year fill in day by day.",
  },
  {
    number: "04",
    title: "Review & adjust",
    description: "Use reflections and filtered analytics to stay aligned as your year unfolds.",
  },
];

const FAQS = [
  {
    q: "Is my data private from other users?",
    a: "Yes. Every account has its own isolated workspace under its user ID in PostgreSQL, protected by strict Row Level Security policies so nobody else can access your records.",
  },
  {
    q: "Do I have to use predefined categories?",
    a: "No. Year One ships with a clean slate. Create any categories, goals, habits, and activity types that match your life.",
  },
  {
    q: "How do scheduled rest days work?",
    a: "Mark individual dates or recurring weekdays as rest days. They remain visually distinct on your heatmap and never break your active streak.",
  },
  {
    q: "Can I switch between dark and light themes?",
    a: "Yes. Year One is designed dark-first with an optional light theme and automatic system mode.",
  },
  {
    q: "Can I export or delete my data?",
    a: "Yes. Settings lets you export your full workspace as JSON or permanently delete your account and associated records.",
  },
];

export function LandingPage() {
  const [mobileMenu, setMobileMenu] = React.useState(false);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [light, setLight] = React.useState(false);

  const toggleTheme = () => {
    const next = !light;
    setLight(next);
    applyThemeClass(next ? "light" : "dark");
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[var(--text-secondary)]">
            <a href="#features" className="hover:text-[var(--text-primary)] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">
              How it works
            </a>
            <a href="#preview" className="hover:text-[var(--text-primary)] transition-colors">
              Preview
            </a>
            <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">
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
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <button
            className="md:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            onClick={() => setMobileMenu((v) => !v)}
            aria-label="Toggle navigation"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-sm text-[var(--text-secondary)]">
              <a href="#features" onClick={() => setMobileMenu(false)}>Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenu(false)}>How it works</a>
              <a href="#preview" onClick={() => setMobileMenu(false)}>Preview</a>
              <a href="#faq" onClick={() => setMobileMenu(false)}>FAQ</a>
            </div>
            <div className="flex gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <Button asChild variant="secondary" size="sm" className="flex-1">
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild size="sm" className="flex-1">
                <Link href="/signup">Get Started</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
        {/* Subtle ambient gradient backdrop */}
        <div
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[540px] w-[900px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(71,72,207,0.22)_0%,rgba(139,92,246,0.1)_40%,transparent_72%)] blur-2xl"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-20 pb-16 lg:pt-28 lg:pb-24 relative">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="mx-auto max-w-2xl text-center space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[var(--bg-secondary)] px-3.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#629543]" />
              Personal Goal Tracking &amp; Daily Execution
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06] text-gradient">
              Make Every Day Count.
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl mx-auto">
              Turn your ambitions into meaningful progress. Set goals, track your days,
              and build consistency—one day at a time.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/signup">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
                <a href="#features">Explore Features</a>
              </Button>
            </div>
          </motion.div>

          {/* Real App Screenshot Showcase (Peek + Natural Swipe) */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
          >
            <HeroShowcaseCarousel />
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-20 lg:py-24">
        <div className="max-w-xl space-y-2 mb-12">
          <p className="text-xs font-mono uppercase tracking-wider text-[#a78bfa]">
            Features
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
            Simple on day one. Flexible as you grow.
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Every tool connects cleanly—so planning, executing, and reviewing feel effortless.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3 hover:border-[var(--border-strong)] hover:-translate-y-0.5 transition-all duration-200 surface-sheen"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[linear-gradient(135deg,rgba(25,25,182,0.28)_0%,rgba(139,92,246,0.22)_100%)] border border-white/10 text-[#a78bfa]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold">{feat.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-20 lg:py-24">
          <div className="max-w-xl space-y-2 mb-12">
            <p className="text-xs font-mono uppercase tracking-wider text-[#88be66]">
              How it works
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
              Four calm steps to lasting momentum.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map((s) => (
              <div
                key={s.number}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3 card-gradient-blue"
              >
                <span className="font-mono text-xs font-semibold text-gradient-brand">
                  {s.number}
                </span>
                <h3 className="text-sm font-semibold">{s.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {s.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-20 lg:py-24">
        <div className="text-center space-y-2 mb-10">
          <p className="text-xs font-mono uppercase tracking-wider text-[#a78bfa]">FAQ</p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
            Common questions
          </h2>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="flex w-full items-center justify-between py-4 text-left text-sm font-medium hover:text-[#a78bfa] transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {open && (
                  <p className="pb-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        <div className="rounded-3xl border border-white/10 card-gradient-brand gradient-border px-6 py-16 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gradient">
            Start building consistency today.
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Create your private workspace and shape it around what matters most to you.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/signup">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/login">Login</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)]">
        <div className="mx-auto flex flex-col sm:flex-row max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-8 text-xs text-[var(--text-tertiary)]">
          <BrandLogo size="sm" />
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-[var(--text-primary)]">Features</a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)]">How it works</a>
            <a href="#faq" className="hover:text-[var(--text-primary)]">FAQ</a>
            <Link href="/login" className="hover:text-[var(--text-primary)]">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
