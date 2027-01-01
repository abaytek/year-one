# Year One — Personal Goal Tracking & Daily Execution Platform

A multi-user goal tracking, daily execution, habit consistency, and analytics web application built with Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui (Radix UI), Firebase Auth, Cloud Firestore, Recharts, and Framer Motion.

## Key Capabilities

- **Public Marketing Landing Page (`/`)** — Hero, features, how it works, illustrative UI preview, FAQ, and responsive navigation.
- **Multi-User Auth (`/login`, `/signup`, `/reset-password`)** — Google Sign-In, Email/Password registration & login, email verification, password reset, and isolated per-user workspaces.
- **Onboarding Wizard (`/onboarding`)** — 6-step skippable setup with zero forced lifestyle categories.
- **Overview Dashboard (`/dashboard`)** — Greeting, overall progress, customizable & reorderable widgets, active goals, today's activities & habits, compact heatmap, weekly chart, achievements, and upcoming milestones.
- **Dynamic Goals (`/goals`)** — Numeric, percentage, binary, counter, financial, project-based, and custom goals with duplicate, pause, archive, reorder, progress history, and milestones.
- **Daily Tracker (`/tracker`)** — Day / Week / Month views, quick add, goal linking, repeating schedules, rest-day protection, and reusable daily templates.
- **Habits (`/habits`)** — Independent habit tracker with daily, weekday, weekly, and custom interval frequencies, 14-day toggle strip, streaks, and 30-day completion rate.
- **Activity Heatmap (`/activity`)** — Full-year GitHub-style graph with filter by All / Goal / Habit, year switcher, rest-day protection, and configurable scoring thresholds.
- **Calendar (`/calendar`)** — Month / Week / Day views with accessible activity rescheduling.
- **Journal (`/journal`)** — Free writing, achievements, lessons learned, tomorrow's priorities, mood tracking, goal reflections, and search/filtering.
- **Analytics (`/analytics`)** — Filtered real-data charts (date range, goal, category, activity type) with clean empty states when data is insufficient.
- **Settings (`/settings`)** — Profile, theme (dark/light/system), date format, week start day, timezone, custom categories & activity types, dashboard widget customization, notifications, JSON data export, and full account deletion.

## Setup & Deployment

1. Copy `.env.example` to `.env.local` and add your Firebase Web App credentials.
2. In Firebase Console:
   - Enable **Authentication** → **Google** and **Email/Password**.
   - Create a **Cloud Firestore** database.
   - Add your local/Vercel domains under **Authentication → Settings → Authorized domains**.
3. Deploy Firestore rules and indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Start locally:
   ```bash
   npm run dev
   ```
5. Deploy to Vercel with the same `NEXT_PUBLIC_FIREBASE_*` environment variables configured.
