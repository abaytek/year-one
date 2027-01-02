/**
 * Privacy-first product analytics abstraction.
 *
 * Rules:
 * - Never sends emails, names, goal titles, journal text, or any PII.
 * - Safe no-op when `NEXT_PUBLIC_ANALYTICS_ENDPOINT` is not configured.
 * - Never throws or blocks user interactions.
 */

export type ProductEventName =
  | "landing_view"
  | "landing_cta_click"
  | "signup_started"
  | "signup_completed"
  | "onboarding_started"
  | "onboarding_completed"
  | "first_goal_created"
  | "first_habit_created"
  | "task_completed"
  | "habit_completed"
  | "challenge_joined"
  | "recovery_banner_shown"
  | "recovery_banner_action"
  | "checklist_dismissed"
  | "weekly_review_saved";

export type SafeEventProps = Record<string, string | number | boolean | undefined>;

export const HERO_HEADLINE_VARIANTS = {
  a: "Your Goals Deserve More Than Good Intentions.",
  b: "Build Better Habits. Become Who You Want to Be.",
  c: "Small Steps Today. A Better You Tomorrow.",
} as const;

export type HeroHeadlineVariant = keyof typeof HERO_HEADLINE_VARIANTS;

export function resolveHeroVariant(raw?: string | null): HeroHeadlineVariant {
  const key = (raw || "").toLowerCase();
  if (key === "b" || key === "c") return key;
  return "a";
}

export function trackEvent(name: ProductEventName, props?: SafeEventProps): void {
  if (typeof window === "undefined") return;
  const endpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;
  if (!endpoint) {
    if (process.env.NODE_ENV === "development") {
      // Lightweight dev-only visibility; never logs user content or PII
      console.debug("[analytics]", name, props ?? {});
    }
    return;
  }

  try {
    const payload = JSON.stringify({
      event: name,
      props: props ?? {},
      ts: new Date().toISOString(),
      path: window.location.pathname,
    });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon(endpoint, blob);
    } else {
      void fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Analytics must never interrupt UX
  }
}
