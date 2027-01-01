import type { User as SupabaseUser, EmailOtpType } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "./client";

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerData: Array<{ providerId: string }>;
}

export function mapSupabaseUser(u: SupabaseUser): AuthUser {
  const meta = u.user_metadata || {};
  const provider = (u.app_metadata?.provider as string) || "email";
  return {
    uid: u.id,
    email: u.email ?? null,
    displayName:
      (meta.full_name as string) ||
      (meta.name as string) ||
      u.email?.split("@")[0] ||
      null,
    photoURL: (meta.avatar_url as string) || (meta.picture as string) || null,
    emailVerified: Boolean(u.email_confirmed_at),
    providerData: [
      { providerId: provider === "google" ? "google.com" : "password" },
    ],
  };
}

export async function signInWithGoogle(): Promise<void> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");
  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback`
      : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  if (!data.user) throw new Error("Sign in succeeded but no user returned.");
  return mapSupabaseUser(data.user);
}

async function postAuthEmail(
  endpoint: string,
  payload: Record<string, string | undefined>
): Promise<void> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Could not send email via Google SMTP.");
  }
}

export interface RegisterResult {
  user: AuthUser | null;
  requiresEmailVerification: boolean;
  verificationSent: boolean;
  verificationError?: string;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<RegisterResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim();

  // Preferred production flow: single atomic signup token + Google SMTP email
  // (avoids Supabase sending a duplicate/conflicting token email).
  const apiRes = await fetch("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: normalizedEmail,
      password,
      name: cleanName || undefined,
    }),
  });
  const apiData = (await apiRes.json().catch(() => ({}))) as {
    ok?: boolean;
    fallback?: boolean;
    requiresEmailVerification?: boolean;
    verificationSent?: boolean;
    error?: string;
  };

  if (apiRes.ok && apiData.ok) {
    return {
      user: null,
      requiresEmailVerification: apiData.requiresEmailVerification ?? true,
      verificationSent: apiData.verificationSent ?? true,
      verificationError: apiData.verificationSent === false ? apiData.error : undefined,
    };
  }

  // Real validation / conflict / rate-limit errors should bubble directly to the user
  if (!apiData.fallback) {
    throw new Error(apiData.error || "Could not create your account.");
  }

  // Fallback when SUPABASE_SERVICE_ROLE_KEY or Google SMTP is not configured
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: cleanName ? { full_name: cleanName } : undefined,
      emailRedirectTo:
        typeof window !== "undefined"
          ? `${window.location.origin}/verify-email`
          : undefined,
    },
  });
  if (error) throw error;

  // Supabase returns an empty identities array when email confirmations are on
  // and the email is already registered (anti-enumeration behavior).
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error("An account with this email already exists. Try signing in instead.");
  }

  const authUser = data.user ? mapSupabaseUser(data.user) : null;
  const requiresEmailVerification = !data.session;

  return {
    user: authUser,
    requiresEmailVerification,
    verificationSent: requiresEmailVerification,
  };
}

export async function resendVerificationEmailByAddress(
  email: string,
  name?: string
): Promise<{ alreadyVerified?: boolean }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error("Please enter your email address.");
  }

  const res = await fetch("/api/auth/send-verification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: normalizedEmail,
      name: name?.trim() || undefined,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    alreadyVerified?: boolean;
    error?: string;
  };

  if (res.ok && data.ok) {
    return { alreadyVerified: Boolean(data.alreadyVerified) };
  }

  // Fallback to Supabase's built-in resend only when server SMTP/admin isn't configured
  if (res.status === 503) {
    const supabase = getSupabaseBrowser();
    if (supabase) {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: {
          emailRedirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/verify-email`
              : undefined,
        },
      });
      if (error) throw error;
      return {};
    }
  }

  throw new Error(data.error || "Could not send verification email.");
}

export async function resendVerificationEmail(user: AuthUser): Promise<void> {
  if (!user.email) {
    throw new Error("No email address associated with this account.");
  }
  await resendVerificationEmailByAddress(user.email, user.displayName || undefined);
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  await postAuthEmail("/api/auth/send-password-reset", {
    email: normalizedEmail,
  });
}

export async function verifyActionToken(
  tokenHash: string,
  type: EmailOtpType
): Promise<AuthUser | null> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type,
  });
  if (error) throw error;
  return data.user ? mapSupabaseUser(data.user) : null;
}

export async function completePasswordReset(
  newPassword: string,
  email?: string,
  signOutAfter = true
): Promise<void> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  if (email) {
    void fetch("/api/auth/send-security-notice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, event: "password_changed" }),
    }).catch(() => {});
  }
  if (signOutAfter) {
    await supabase.auth.signOut().catch(() => {});
  }
}

export async function updateUserDisplayName(
  _user: AuthUser,
  displayName: string
): Promise<void> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.auth.updateUser({
    data: { full_name: displayName.trim() },
  });
  if (error) throw error;
}

export async function signOutUser(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      // Clear user-scoped session & local preferences to prevent account-switching leaks
      for (const k of Object.keys(window.sessionStorage)) {
        if (k.startsWith("yo_") || k.startsWith("yearone_")) {
          window.sessionStorage.removeItem(k);
        }
      }
      for (const k of Object.keys(window.localStorage)) {
        if (k.startsWith("yo_user_") || k.startsWith("yearone_tracker_")) {
          window.localStorage.removeItem(k);
        }
      }
      if ("caches" in window) {
        void window.caches.delete("year-one-nav-v2").catch(() => {});
      }
    } catch {
      // Ignore storage access errors
    }
  }
  const supabase = getSupabaseBrowser();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function reauthAndDeleteAccount(
  user: AuthUser,
  password?: string
): Promise<void> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new Error("Supabase is not configured.");

  const providerId = user.providerData[0]?.providerId;
  if (providerId !== "google.com" && password && user.email) {
    const { error: reauthErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (reauthErr) throw reauthErr;
  }

  // Delete all user-owned database rows first via SECURITY DEFINER RPC
  const { error: rpcErr } = await supabase.rpc("delete_my_workspace");
  if (rpcErr) throw rpcErr;

  // Attempt privileged auth.users deletion via server route
  await fetch("/api/auth/delete-account", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  }).catch(() => {});

  await supabase.auth.signOut();
}

export function formatAuthError(error: unknown): string {
  if (!(error instanceof Error)) return "Authentication failed.";
  const msg = error.message;
  if (/invalid login credentials/i.test(msg)) {
    return "Invalid email or password.";
  }
  if (/already registered|user already exists/i.test(msg)) {
    return "An account with this email already exists. Try signing in.";
  }
  if (/same password|different from the old/i.test(msg)) {
    return "Your new password must be different from your previous password.";
  }
  if (/weak password|password.*easy|compromised/i.test(msg)) {
    return "Please choose a stronger password (mix letters, numbers, and symbols).";
  }
  if (/password should be at least/i.test(msg)) {
    return "Password must be at least 6 characters.";
  }
  if (/expired/i.test(msg)) {
    return "This link has expired. Please request a new one.";
  }
  if (/invalid.*token|invalid.*otp|already been used|session missing/i.test(msg)) {
    return "This link is invalid or has already been used.";
  }
  if (/rate limit|too many/i.test(msg)) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (/email not confirmed/i.test(msg)) {
    return "Please verify your email address before signing in.";
  }
  return msg;
}
