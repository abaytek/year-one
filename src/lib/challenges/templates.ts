import {
  Dumbbell,
  BookOpen,
  Flame,
  ShieldCheck,
  Sunrise,
  Smartphone,
  Code2,
  Wallet,
  Sparkles,
  Brain,
  Trophy,
  Zap,
  Target,
  HeartPulse,
  Compass,
  type LucideIcon,
} from "lucide-react";
import type {
  ChallengeCategory,
  ChallengeDifficulty,
  ChallengeRequirementType,
  ChallengeTemplate,
  MissedDayPolicy,
} from "@/lib/types";

export const CHALLENGE_ICON_MAP: Record<string, LucideIcon> = {
  flame: Flame,
  shield: ShieldCheck,
  dumbbell: Dumbbell,
  book: BookOpen,
  sunrise: Sunrise,
  smartphone_off: Smartphone,
  code: Code2,
  wallet: Wallet,
  sparkles: Sparkles,
  brain: Brain,
  trophy: Trophy,
  zap: Zap,
  target: Target,
  heart: HeartPulse,
  compass: Compass,
};

export function getChallengeIcon(name?: string): LucideIcon {
  return (name && CHALLENGE_ICON_MAP[name]) || Trophy;
}

export const CHALLENGE_CATEGORY_META: Record<
  ChallengeCategory,
  { label: string; color: string; description: string }
> = {
  discipline: {
    label: "Discipline",
    color: "#8B5CF6",
    description: "Build unshakeable consistency and mental toughness.",
  },
  fitness: {
    label: "Fitness",
    color: "#629543",
    description: "Strengthen your body, stamina, and daily movement.",
  },
  productivity: {
    label: "Productivity",
    color: "#4748CF",
    description: "Sharpen routines, focus blocks, and intentional habits.",
  },
  learning: {
    label: "Learning",
    color: "#3B82F6",
    description: "Compound knowledge, reading volume, and technical skill.",
  },
  mindfulness: {
    label: "Mindfulness",
    color: "#06B6D4",
    description: "Restore calm, attention, and digital clarity.",
  },
  custom: {
    label: "Custom",
    color: "#A855F7",
    description: "Personal challenges tailored to your own ambitions.",
  },
};

export const CHALLENGE_DIFFICULTY_META: Record<
  ChallengeDifficulty,
  { label: string; badge: "secondary" | "success" | "warning" | "danger" }
> = {
  beginner: { label: "Beginner", badge: "success" },
  intermediate: { label: "Intermediate", badge: "secondary" },
  advanced: { label: "Advanced", badge: "warning" },
  extreme: { label: "Extreme", badge: "danger" },
};

export const MISSED_DAY_POLICY_META: Record<
  MissedDayPolicy,
  { label: string; shortLabel: string; description: string }
> = {
  restart_day_1: {
    label: "Restart from Day 1",
    shortLabel: "Strict restart",
    description:
      "Missing any required daily task resets your active attempt to Day 1. Previous attempts are safely archived in your history.",
  },
  limited_misses: {
    label: "Limited Grace Days",
    shortLabel: "Grace limit",
    description:
      "A small number of missed days are allowed. Exceeding the limit prompts a restart or pause.",
  },
  continue: {
    label: "Continue Without Restarting",
    shortLabel: "Keep going",
    description:
      "Missed days are recorded clearly in your calendar, but you keep moving forward toward completion.",
  },
  pause: {
    label: "Pause on Missed Day",
    shortLabel: "Auto-pause",
    description:
      "If a day is missed, the challenge recommends pausing so you can resume intentionally.",
  },
  custom: {
    label: "Custom Policy",
    shortLabel: "Custom rule",
    description: "Follow your own written recovery and accountability rule.",
  },
};

export const REQUIREMENT_TYPE_META: Record<
  ChallengeRequirementType,
  { label: string; description: string; defaultUnit: string; defaultTarget?: number }
> = {
  checkbox: {
    label: "Checkbox",
    description: "Simple done or not done",
    defaultUnit: "",
  },
  numeric: {
    label: "Numeric target",
    description: "Measure pages, liters, reps, or dollars",
    defaultUnit: "units",
    defaultTarget: 10,
  },
  duration: {
    label: "Duration timer",
    description: "Built-in live timer tracked in minutes",
    defaultUnit: "min",
    defaultTarget: 30,
  },
  quantity: {
    label: "Quantity stepper",
    description: "Tap + / - to count glasses, sets, or items",
    defaultUnit: "items",
    defaultTarget: 8,
  },
  text: {
    label: "Text confirmation",
    description: "Write a short commitment or check-in",
    defaultUnit: "",
  },
  photo: {
    label: "Photo evidence",
    description: "Save a compressed visual proof thumbnail",
    defaultUnit: "",
  },
  note: {
    label: "Reflection note",
    description: "Log observations, scores, or daily takeaways",
    defaultUnit: "",
  },
};

/**
 * Curated challenge library.
 * Strict published programs (e.g. 75 Hard) preserve their exact published rules.
 * Community variations (e.g. 75 Soft) are explicitly labeled as adaptations.
 */
export const BUILT_IN_CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    id: "tpl-75-hard",
    name: "75 Hard",
    description:
      "The demanding 75-day mental toughness program with zero compromises, zero cheat meals, and zero missed days.",
    icon: "flame",
    color: "#EF4444",
    durationDays: 75,
    category: "discipline",
    difficulty: "extreme",
    isBuiltIn: true,
    isOfficialRules: true,
    adaptationLabel: "Official published rules",
    featured: true,
    popular: true,
    recommended: true,
    objectives: [
      "Build iron-clad follow-through and mental discipline.",
      "Establish two structured daily movement sessions.",
      "Eliminate negotiable habits around nutrition, alcohol, and reading.",
    ],
    rules: [
      "Follow a structured diet of your choice — zero cheat meals and zero alcohol.",
      "Complete TWO 45-minute workouts every day. One MUST be outdoors regardless of weather.",
      "Drink 1 gallon (3.8 L / 128 oz) of plain water daily.",
      "Read 10 pages of a non-fiction, self-improvement book (audiobooks do not count).",
      "Take a daily progress photo.",
      "No missed days. If you fail any rule on any day, you restart at Day 1.",
    ],
    preparation: [
      "Pick a clear, sustainable nutrition plan before Day 1.",
      "Choose your first physical non-fiction book.",
      "Plan weather-appropriate clothing for outdoor workouts.",
      "Prepare a measured water bottle or jug.",
    ],
    safetyNote:
      "Health & safety note: 75 Hard is intense. Two daily 45-minute workouts and 1 gallon of water may not fit every body or medical condition. Consult a qualified clinician before starting, prioritize safe outdoor weather conditions, adjust workout intensity (walking/yoga/stretching count), and stop if experiencing injury or illness.",
    completionCriteria:
      "Complete all 6 daily requirements for 75 consecutive calendar days without restarting.",
    missedDayPolicy: "restart_day_1",
    allowRestDays: false,
    requirements: [
      {
        id: "r-diet",
        title: "Follow your diet (0 cheat meals, 0 alcohol)",
        type: "checkbox",
        required: true,
      },
      {
        id: "r-workout-in",
        title: "45-min Indoor / Primary Workout",
        description: "Any structured movement session (strength, cardio, mobility, yoga).",
        type: "duration",
        target: 45,
        unit: "min",
        required: true,
      },
      {
        id: "r-workout-out",
        title: "45-min Outdoor Workout",
        description: "Must be completed outdoors regardless of weather.",
        type: "duration",
        target: 45,
        unit: "min",
        required: true,
      },
      {
        id: "r-water",
        title: "Drink 1 gallon (128 oz) of water",
        description: "Track in 16 oz glasses (8 = 1 gallon).",
        type: "quantity",
        target: 8,
        unit: "x16oz",
        required: true,
      },
      {
        id: "r-read",
        title: "Read 10 pages (non-fiction)",
        description: "Physical or e-book only; audiobooks do not count.",
        type: "numeric",
        target: 10,
        unit: "pages",
        required: true,
      },
      {
        id: "r-photo",
        title: "Daily progress photo",
        description: "Stored privately as a compressed thumbnail in your log.",
        type: "photo",
        required: true,
      },
    ],
    milestones: [
      { day: 7, title: "First Week Locked In", description: "You survived the initial resistance." },
      { day: 21, title: "Habit Threshold", description: "Three full weeks of unbroken execution." },
      { day: 38, title: "Halfway Point", description: "Past the midpoint — keep standards high." },
      { day: 60, title: "Final Stretch", description: "Only 15 days remain." },
      { day: 75, title: "75 Hard Finisher", description: "75 consecutive days completed." },
    ],
  },
  {
    id: "tpl-75-soft",
    name: "75 Soft",
    description:
      "A balanced, sustainable adaptation of 75 Hard focused on healthy routines, steady movement, and long-term consistency.",
    icon: "shield",
    color: "#8B5CF6",
    durationDays: 75,
    category: "discipline",
    difficulty: "intermediate",
    isBuiltIn: true,
    isOfficialRules: false,
    adaptationLabel: "Community adaptation (not official 75 Hard)",
    popular: true,
    recommended: true,
    objectives: [
      "Build healthy eating, movement, hydration, and reading habits sustainably.",
      "Allow social flexibility without abandoning daily structure.",
    ],
    rules: [
      "Eat well and drink alcohol only on social occasions.",
      "Train for 45 minutes daily, including one active recovery day per week.",
      "Drink 3 liters of water each day.",
      "Read 10 pages of any book you enjoy.",
      "Grace limit: up to 3 missed days across the 75 days before a reset is recommended.",
    ],
    preparation: [
      "Pick one book to start reading tonight.",
      "Schedule your weekly active recovery day.",
    ],
    safetyNote:
      "Adjust workout intensity and hydration goals to match your personal health needs and climate.",
    completionCriteria:
      "Stay consistent for 75 days with no more than 3 missed days.",
    missedDayPolicy: "limited_misses",
    maxMissedDays: 3,
    allowRestDays: true,
    restDaysPerWeek: 1,
    requirements: [
      { id: "r-eat", title: "Eat well (alcohol social only)", type: "checkbox", required: true },
      { id: "r-train", title: "45-min workout or active recovery", type: "duration", target: 45, unit: "min", required: true },
      { id: "r-water", title: "Drink 3 L of water", type: "quantity", target: 6, unit: "x500ml", required: true },
      { id: "r-read", title: "Read 10 pages (any book)", type: "numeric", target: 10, unit: "pages", required: true },
    ],
    milestones: [
      { day: 7, title: "Week 1 Complete" },
      { day: 30, title: "One Month Strong" },
      { day: 50, title: "Two-Thirds Complete" },
      { day: 75, title: "75 Soft Finisher" },
    ],
  },
  {
    id: "tpl-30-discipline",
    name: "30-Day Discipline Challenge",
    description:
      "Eliminate procrastination by hitting four core pillars every single day for a full month.",
    icon: "target",
    color: "#4748CF",
    durationDays: 30,
    category: "discipline",
    difficulty: "intermediate",
    isBuiltIn: true,
    popular: true,
    recommended: true,
    objectives: [
      "Strengthen daily execution before noon.",
      "Keep promises made to yourself for 30 days.",
    ],
    rules: [
      "Complete one deep focus block before checking distracting apps.",
      "Move your body intentionally for at least 30 minutes.",
      "Write a short daily check-in reflecting on execution.",
      "Missed days are logged visibly; keep going the next morning.",
    ],
    preparation: ["Define your #1 priority task for tomorrow morning."],
    completionCriteria: "Reach at least 26 completed days out of 30.",
    missedDayPolicy: "continue",
    allowRestDays: false,
    requirements: [
      { id: "r-focus", title: "60-min distraction-free focus block", type: "duration", target: 60, unit: "min", required: true },
      { id: "r-move", title: "30-min intentional movement", type: "duration", target: 30, unit: "min", required: true },
      { id: "r-plan", title: "Plan tomorrow's top 3 priorities", type: "text", required: true },
      { id: "r-reflect", title: "Evening honesty check-in", type: "note", required: true },
    ],
    milestones: [
      { day: 7, title: "Momentum Built" },
      { day: 15, title: "Halfway Mark" },
      { day: 30, title: "Discipline Proven" },
    ],
  },
  {
    id: "tpl-30-reading",
    name: "30-Day Reading Challenge",
    description:
      "Turn reading into an effortless daily ritual and finish 1–2 full books this month.",
    icon: "book",
    color: "#3B82F6",
    durationDays: 30,
    category: "learning",
    difficulty: "beginner",
    isBuiltIn: true,
    popular: true,
    recommended: true,
    objectives: ["Read 20 pages daily.", "Capture one memorable idea every session."],
    rules: [
      "Read at least 20 pages per day (any format you prefer).",
      "Write down one key takeaway or quote daily.",
    ],
    preparation: ["Place your book on your pillow or desk so it's effortless to start."],
    completionCriteria: "Log reading sessions consistently across 30 days.",
    missedDayPolicy: "continue",
    allowRestDays: false,
    requirements: [
      { id: "r-pages", title: "Read 20 pages", type: "numeric", target: 20, unit: "pages", required: true },
      { id: "r-takeaway", title: "Capture 1 key takeaway", type: "note", required: false },
    ],
    milestones: [
      { day: 7, title: "140+ Pages Read" },
      { day: 15, title: "First Book Territory" },
      { day: 30, title: "600+ Pages Completed" },
    ],
  },
  {
    id: "tpl-30-fitness",
    name: "30-Day Fitness Challenge",
    description:
      "Build strength, energy, and cardio capacity with realistic daily targets and weekly rest.",
    icon: "dumbbell",
    color: "#629543",
    durationDays: 30,
    category: "fitness",
    difficulty: "intermediate",
    isBuiltIn: true,
    popular: true,
    objectives: ["Move every day.", "Hit daily step and hydration targets."],
    rules: [
      "Complete 30 minutes of strength, cardio, or mobility training.",
      "Walk at least 8,000 steps.",
      "1 intentional rest day allowed per week.",
    ],
    preparation: ["Set up shoes and workout attire the night before."],
    safetyNote:
      "Warm up properly, prioritize form over speed, and take your scheduled recovery day seriously.",
    completionCriteria: "Complete all active workout days across the 30-day block.",
    missedDayPolicy: "continue",
    allowRestDays: true,
    restDaysPerWeek: 1,
    requirements: [
      { id: "r-train", title: "30-min training session", type: "duration", target: 30, unit: "min", required: true },
      { id: "r-steps", title: "Reach 8,000 steps", type: "numeric", target: 8000, unit: "steps", required: true },
      { id: "r-water", title: "Drink 8 glasses of water", type: "quantity", target: 8, unit: "glasses", required: true },
    ],
    milestones: [
      { day: 7, title: "First Full Week" },
      { day: 14, title: "Stamina Rising" },
      { day: 30, title: "30-Day Athlete" },
    ],
  },
  {
    id: "tpl-21-morning",
    name: "21-Day Morning Routine",
    description:
      "Own your first hour of the day to protect focus, calm, and energy before the world asks for your attention.",
    icon: "sunrise",
    color: "#F59E0B",
    durationDays: 21,
    category: "productivity",
    difficulty: "beginner",
    isBuiltIn: true,
    recommended: true,
    objectives: ["Wake consistently.", "Avoid social feeds for the first 45 minutes."],
    rules: [
      "No social media for the first 45 minutes after waking.",
      "Hydrate and get 10 minutes of natural daylight.",
      "Review your top 3 priorities before starting work.",
      "Up to 2 grace days permitted.",
    ],
    preparation: ["Keep your phone charging outside arm's reach overnight."],
    completionCriteria: "Finish 21 days with at most 2 missed mornings.",
    missedDayPolicy: "limited_misses",
    maxMissedDays: 2,
    allowRestDays: false,
    requirements: [
      { id: "r-nophone", title: "45 min screen-free morning", type: "checkbox", required: true },
      { id: "r-water", title: "Drink 1 full glass of water", type: "checkbox", required: true },
      { id: "r-sun", title: "10-min morning light / walk", type: "duration", target: 10, unit: "min", required: true },
      { id: "r-priorities", title: "Write today's top priority", type: "text", required: true },
    ],
    milestones: [
      { day: 7, title: "Morning Rhythm" },
      { day: 14, title: "Automatic Flow" },
      { day: 21, title: "Routine Installed" },
    ],
  },
  {
    id: "tpl-30-nosocial",
    name: "30-Day No Social Media Challenge",
    description:
      "Reclaim hours of deep attention every day by stepping away from algorithmic feeds for 30 days.",
    icon: "smartphone_off",
    color: "#EC4899",
    durationDays: 30,
    category: "discipline",
    difficulty: "intermediate",
    isBuiltIn: true,
    popular: true,
    objectives: ["Eliminate doomscrolling.", "Replace feed time with real hobbies and rest."],
    rules: [
      "Zero recreational scrolling on social media apps or web feeds.",
      "Messaging loved ones directly is allowed.",
      "Strict rule: opening feeds breaks the streak and restarts Day 1.",
    ],
    preparation: ["Log out and remove social apps from your home screen."],
    completionCriteria: "Complete 30 consecutive feed-free days.",
    missedDayPolicy: "restart_day_1",
    allowRestDays: false,
    requirements: [
      { id: "r-clean", title: "Zero social media scrolling today", type: "checkbox", required: true },
      { id: "r-replace", title: "Log 1 offline replacement activity", type: "text", required: true },
    ],
    milestones: [
      { day: 3, title: "Urge Peak Passed" },
      { day: 14, title: "Attention Restored" },
      { day: 30, title: "Digital Freedom" },
    ],
  },
  {
    id: "tpl-30-coding",
    name: "30-Day Coding Challenge",
    description:
      "Ship daily progress, sharpen problem-solving skills, and build real projects with focused daily practice.",
    icon: "code",
    color: "#3B82F6",
    durationDays: 30,
    category: "learning",
    difficulty: "intermediate",
    isBuiltIn: true,
    popular: true,
    objectives: ["Write real code every day.", "Document what you built or learned."],
    rules: [
      "Spend at least 45 focused minutes coding, debugging, or studying CS.",
      "Record a short summary of what you shipped or understood.",
    ],
    preparation: ["Pick one project repository or curriculum track."],
    completionCriteria: "Complete 30 days of deliberate engineering practice.",
    missedDayPolicy: "continue",
    allowRestDays: false,
    requirements: [
      { id: "r-code", title: "45-min focused coding session", type: "duration", target: 45, unit: "min", required: true },
      { id: "r-log", title: "Summary of what you shipped / learned", type: "text", required: true },
    ],
    milestones: [
      { day: 7, title: "Shipping Streak" },
      { day: 15, title: "Halfway Builder" },
      { day: 30, title: "30-Day Engineer" },
    ],
  },
  {
    id: "tpl-30-finance",
    name: "30-Day Financial Discipline Challenge",
    description:
      "Bring total awareness to spending, eliminate impulse purchases, and reinforce intentional saving habits.",
    icon: "wallet",
    color: "#629543",
    durationDays: 30,
    category: "productivity",
    difficulty: "beginner",
    isBuiltIn: true,
    objectives: ["Track every expense.", "Practice mindful, planned purchasing."],
    rules: [
      "Record every purchase made today (or confirm a no-spend day).",
      "Pause 48 hours before any non-essential purchase.",
    ],
    preparation: ["Set a clear monthly savings target."],
    completionCriteria: "30 days of transparent daily money awareness.",
    missedDayPolicy: "continue",
    allowRestDays: false,
    requirements: [
      { id: "r-track", title: "Track all spending today", type: "checkbox", required: true },
      { id: "r-noimpulse", title: "Zero impulse purchases", type: "checkbox", required: true },
      { id: "r-saved", title: "Amount saved / invested today", type: "numeric", target: 1, unit: "$", required: false },
    ],
    milestones: [
      { day: 7, title: "First Clean Week" },
      { day: 15, title: "Clear Cashflow" },
      { day: 30, title: "Financial Clarity" },
    ],
  },
  {
    id: "tpl-7-detox",
    name: "7-Day Digital Detox",
    description:
      "A gentle one-week reset to lower screen fatigue, improve sleep quality, and rediscover calm focus.",
    icon: "sparkles",
    color: "#06B6D4",
    durationDays: 7,
    category: "mindfulness",
    difficulty: "beginner",
    isBuiltIn: true,
    recommended: true,
    objectives: ["Cut unnecessary evening screen time.", "Reconnect offline daily."],
    rules: [
      "No recreational screens 60 minutes before sleep.",
      "Spend at least 20 minutes outside without headphones.",
    ],
    preparation: ["Turn on Do Not Disturb schedules for evening hours."],
    completionCriteria: "Complete 7 calm, screen-light days.",
    missedDayPolicy: "continue",
    allowRestDays: false,
    requirements: [
      { id: "r-sleep", title: "Screen-free hour before bed", type: "checkbox", required: true },
      { id: "r-outside", title: "20-min unplugged outdoor walk", type: "duration", target: 20, unit: "min", required: true },
      { id: "r-note", title: "How did your mind feel today?", type: "note", required: false },
    ],
    milestones: [
      { day: 3, title: "Calmer Evenings" },
      { day: 7, title: "Reset Complete" },
    ],
  },
  {
    id: "tpl-30-meditation",
    name: "30-Day Meditation Challenge",
    description:
      "Train steady awareness, emotional balance, and presence in just 10 quiet minutes a day.",
    icon: "brain",
    color: "#06B6D4",
    durationDays: 30,
    category: "mindfulness",
    difficulty: "beginner",
    isBuiltIn: true,
    objectives: ["Practice daily stillness.", "Observe thoughts without reacting."],
    rules: [
      "Complete a 10-minute seated breathwork or mindfulness session.",
      "Note one thing you feel grateful for after sitting.",
    ],
    preparation: ["Choose a quiet corner and consistent daily anchor time."],
    completionCriteria: "Build a peaceful 30-day mindfulness habit.",
    missedDayPolicy: "continue",
    allowRestDays: false,
    requirements: [
      { id: "r-sit", title: "10-min meditation session", type: "duration", target: 10, unit: "min", required: true },
      { id: "r-gratitude", title: "One line of gratitude", type: "text", required: false },
    ],
    milestones: [
      { day: 7, title: "70 Quiet Minutes" },
      { day: 15, title: "Steady Breath" },
      { day: 30, title: "Grounded Mind" },
    ],
  },
  {
    id: "tpl-100-consistency",
    name: "100-Day Consistency Challenge",
    description:
      "Show up for your most important craft every single day for 100 days and watch compounding take over.",
    icon: "trophy",
    color: "#8B5CF6",
    durationDays: 100,
    category: "discipline",
    difficulty: "advanced",
    isBuiltIn: true,
    popular: true,
    objectives: [
      "Build unstoppable identity-level consistency.",
      "Allow intentional rest without breaking momentum.",
    ],
    rules: [
      "Complete 1 focused session on your chosen craft daily.",
      "1 rest day allowed per week.",
      "Up to 5 missed days allowed across the full 100-day arc.",
    ],
    preparation: ["Pick one clear craft, goal, or creative project to pursue."],
    completionCriteria: "Reach Day 100 within the grace policy.",
    missedDayPolicy: "limited_misses",
    maxMissedDays: 5,
    allowRestDays: true,
    restDaysPerWeek: 1,
    requirements: [
      { id: "r-craft", title: "Focused craft session", type: "duration", target: 30, unit: "min", required: true },
      { id: "r-proof", title: "Daily progress note", type: "text", required: true },
    ],
    milestones: [
      { day: 10, title: "Double Digits" },
      { day: 25, title: "Quarter Done" },
      { day: 50, title: "Halfway Century" },
      { day: 75, title: "Final Quarter" },
      { day: 100, title: "Century Finisher" },
    ],
  },
];
