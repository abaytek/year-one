import type { EmailOtpType } from "@supabase/supabase-js";

export interface AuthCallbackParams {
  tokenHash: string;
  type: string;
  code: string;
  accessToken: string;
  refreshToken: string;
  error: string;
  errorCode: string;
  errorDescription: string;
  email: string;
  sent: string;
}

const VALID_VERIFY_TYPES: ReadonlySet<EmailOtpType> = new Set([
  "signup",
  "email",
  "magiclink",
  "invite",
  "email_change",
]);

export function normalizeVerifyOtpType(rawType: string): EmailOtpType {
  return VALID_VERIFY_TYPES.has(rawType as EmailOtpType)
    ? (rawType as EmailOtpType)
    : "magiclink";
}

/**
 * Reads Supabase Auth callback parameters from BOTH query string (`?a=1`)
 * and hash fragment (`#a=1`), since Supabase can place tokens or errors
 * in either (or both, as with `?error=access_denied&error_code=otp_expired#error=...`).
 */
export function parseAuthCallbackParams(
  search: string,
  hash: string
): AuthCallbackParams {
  const qs = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hs = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

  const pick = (key: string): string => (qs.get(key) || hs.get(key) || "").trim();

  return {
    tokenHash: pick("token_hash"),
    type: pick("type"),
    code: pick("code"),
    accessToken: pick("access_token"),
    refreshToken: pick("refresh_token"),
    error: pick("error"),
    errorCode: pick("error_code"),
    errorDescription: pick("error_description"),
    email: pick("email"),
    sent: pick("sent"),
  };
}

export function classifyAuthCallbackError(
  errorCode: string,
  error: string,
  errorDescription: string
): "expired" | "invalid" {
  const combined = `${errorCode} ${error} ${errorDescription}`.toLowerCase();
  if (
    errorCode.toLowerCase() === "otp_expired" ||
    combined.includes("expired") ||
    combined.includes("no longer valid")
  ) {
    return "expired";
  }
  return "invalid";
}

export function friendlyCallbackError(
  errorCode: string,
  error: string,
  errorDescription: string,
  kind: "verify" | "reset"
): string {
  const lower = `${errorCode} ${error} ${errorDescription}`.toLowerCase();
  if (errorCode.toLowerCase() === "otp_expired" || lower.includes("expired")) {
    return kind === "verify"
      ? "This verification link has expired or has already been used. Request a fresh link below."
      : "This password reset link has expired or has already been used. Request a fresh link below.";
  }
  if (lower.includes("access_denied")) {
    return kind === "verify"
      ? "We could not verify your email with this link. It may have already been used, replaced by a newer link, or corrupted by an email scanner."
      : "We could not validate this password reset link. It may have already been used or replaced by a newer request.";
  }
  if (errorDescription) {
    return errorDescription;
  }
  return kind === "verify"
    ? "Email verification failed. Please request a new confirmation link."
    : "This reset link is invalid. Please request a new one.";
}

/**
 * Removes sensitive tokens or error fragments from the URL bar without reloading.
 */
export function scrubAuthUrl(pathname: string, keepParams?: Record<string, string>): void {
  if (typeof window === "undefined") return;
  const qs = new URLSearchParams();
  if (keepParams) {
    for (const [k, v] of Object.entries(keepParams)) {
      if (v) qs.set(k, v);
    }
  }
  const next = qs.toString() ? `${pathname}?${qs.toString()}` : pathname;
  window.history.replaceState(null, "", next);
}
