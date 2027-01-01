import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Server-only helpers for custom auth action links, abuse rate limiting,
 * CSRF origin validation, PostgREST filter sanitization, and safe errors.
 * Never logs action tokens, passwords, or secret values.
 */

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (rateBuckets.size > 2000) {
    for (const [k, list] of rateBuckets) {
      const kept = list.filter((t) => t > cutoff);
      if (kept.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, kept);
    }
  }

  const hits = (rateBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= maxRequests) {
    const oldest = hits[0] ?? now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  hits.push(now);
  rateBuckets.set(key, hits);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Shared serverless-safe rate limiter backed by PostgreSQL RPC `check_rate_limit`.
 * Falls back cleanly to in-memory sliding window if migration 0005 is not yet applied.
 */
export async function checkRateLimitShared(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const admin = getSupabaseAdmin();
  if (admin) {
    try {
      const { data, error } = await admin.rpc("check_rate_limit", {
        p_key: key.slice(0, 180),
        p_max: maxRequests,
        p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000)),
      });
      if (!error && Array.isArray(data) && data[0]) {
        return {
          allowed: Boolean(data[0].allowed),
          retryAfterSec: Number(data[0].retry_after_sec ?? 0),
        };
      }
    } catch {
      // Graceful fallback to in-memory limiter
    }
  }
  return checkRateLimit(key, maxRequests, windowMs);
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

/**
 * Validates app origin against NEXT_PUBLIC_APP_URL or the request URL's own origin
 * to prevent Host-header / Origin-poisoning attacks on password-reset links.
 */
export function resolveAppOrigin(req: Request): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "");
  if (configured && /^https?:\/\//.test(configured)) {
    return configured;
  }
  try {
    const reqOrigin = new URL(req.url).origin;
    if (/^https?:\/\//.test(reqOrigin)) return reqOrigin;
  } catch {
    // Ignore malformed URL
  }
  return "http://localhost:3000";
}

/**
 * Lightweight CSRF Origin check for cookie-authenticated mutations.
 * Permits same-origin requests and server-to-server calls without an Origin header.
 */
export function verifySameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const expected = resolveAppOrigin(req);
  try {
    const o = new URL(origin).origin;
    if (o === expected) return true;
    const reqOrigin = new URL(req.url).origin;
    return o === reqOrigin;
  } catch {
    return false;
  }
}

/**
 * Strips PostgREST `.or()` filter-injection metacharacters.
 */
export function sanitizeSearchTerm(raw: string, maxLen = 80): string {
  return raw
    .trim()
    .slice(0, maxLen)
    .replace(/[,()*%\\"]/g, "")
    .trim();
}

/**
 * Constant-time string comparison for secrets (e.g. CRON_SECRET).
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

/**
 * Validates the authenticated Supabase user from server cookies.
 */
export async function requireAuthenticatedUser(): Promise<
  | { ok: true; user: { id: string; email: string } }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createSupabaseServer();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication service unavailable." },
        { status: 503 }
      ),
    };
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user || !user.email) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, user: { id: user.id, email: user.email } };
}
