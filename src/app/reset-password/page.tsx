"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Mail,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  completePasswordReset,
  formatAuthError,
  sendResetPasswordEmail,
  verifyActionToken,
} from "@/lib/supabase/auth";
import {
  classifyAuthCallbackError,
  friendlyCallbackError,
  parseAuthCallbackParams,
  scrubAuthUrl,
} from "@/lib/supabase/auth-url";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

type ResetStage =
  | "request"
  | "request_sent"
  | "verifying"
  | "enter_password"
  | "expired"
  | "invalid"
  | "success";

const RESEND_COOLDOWN_SEC = 60;

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";

  const [stage, setStage] = React.useState<ResetStage>("request");
  const [statusMessage, setStatusMessage] = React.useState("");
  const [email, setEmail] = React.useState(initialEmail);
  const [verifiedEmail, setVerifiedEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);

  const handledRef = React.useRef(false);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  // Listen for Supabase PASSWORD_RECOVERY event as a safety net for implicit redirects
  React.useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session?.user) {
        setVerifiedEmail(session.user.email || "");
        setStage("enter_password");
        scrubAuthUrl("/reset-password");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  React.useEffect(() => {
    if (handledRef.current || typeof window === "undefined") return;
    handledRef.current = true;

    const params = parseAuthCallbackParams(window.location.search, window.location.hash);
    if (params.email) {
      queueMicrotask(() => setEmail(params.email));
    }

    const hasIncomingAction = Boolean(
      params.error ||
        params.errorCode ||
        params.tokenHash ||
        params.code ||
        (params.accessToken && params.refreshToken) ||
        params.type === "recovery"
    );
    if (!hasIncomingAction) return;

    const run = async () => {
      setStage("verifying");

      // 1. Explicit error returned in query string OR hash fragment
      if (params.error || params.errorCode) {
        const kind = classifyAuthCallbackError(
          params.errorCode,
          params.error,
          params.errorDescription
        );
        const message = friendlyCallbackError(
          params.errorCode,
          params.error,
          params.errorDescription,
          "reset"
        );
        scrubAuthUrl("/reset-password", params.email ? { email: params.email } : undefined);
        setStatusMessage(message);
        setStage(kind);
        return;
      }

      // 2. Direct token_hash recovery link (Google SMTP / Supabase custom template)
      if (params.tokenHash) {
        try {
          const account = await verifyActionToken(params.tokenHash, "recovery");
          scrubAuthUrl("/reset-password");
          setVerifiedEmail(account?.email || "");
          setStage("enter_password");
        } catch (err: unknown) {
          scrubAuthUrl("/reset-password");
          const raw = err instanceof Error ? err.message : "";
          const isExpired = /expired/i.test(raw);
          setStatusMessage(
            isExpired
              ? "This password reset link has expired or has already been used. Request a fresh link below."
              : "This password reset link is invalid or has already been used. Request a fresh link below."
          );
          setStage(isExpired ? "expired" : "invalid");
        }
        return;
      }

      const supabase = getSupabaseBrowser();
      if (!supabase) {
        setStatusMessage("Authentication is not configured.");
        setStage("invalid");
        return;
      }

      // 3. PKCE code exchange (`?code=...`)
      if (params.code) {
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
          scrubAuthUrl("/reset-password");
          if (error) {
            const isExpired = /expired/i.test(error.message);
            setStatusMessage(
              isExpired
                ? "This password reset link has expired or has already been used. Request a fresh link below."
                : "This password reset link is invalid or has already been used. Request a fresh link below."
            );
            setStage(isExpired ? "expired" : "invalid");
            return;
          }
          setVerifiedEmail(data.user?.email || "");
          setStage("enter_password");
        } catch {
          scrubAuthUrl("/reset-password");
          setStatusMessage("We could not validate this reset link. Please request a new one.");
          setStage("invalid");
        }
        return;
      }

      // 4. Implicit hash tokens (`#access_token=...&refresh_token=...&type=recovery`)
      if (params.accessToken && params.refreshToken) {
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: params.accessToken,
            refresh_token: params.refreshToken,
          });
          scrubAuthUrl("/reset-password");
          if (error || !data.user) {
            const isExpired = Boolean(error && /expired/i.test(error.message));
            setStatusMessage(
              isExpired
                ? "This password reset link has expired. Request a fresh link below."
                : "This password reset link is invalid or has already been used."
            );
            setStage(isExpired ? "expired" : "invalid");
            return;
          }
          setVerifiedEmail(data.user.email || "");
          setStage("enter_password");
        } catch {
          scrubAuthUrl("/reset-password");
          setStatusMessage("We could not validate this reset link. Please request a new one.");
          setStage("invalid");
        }
        return;
      }

      // 5. Bare `?type=recovery` — only allow if a valid session already exists
      const { data } = await supabase.auth.getUser();
      scrubAuthUrl("/reset-password");
      if (data.user) {
        setVerifiedEmail(data.user.email || "");
        setStage("enter_password");
      } else {
        setStatusMessage("This password reset link is missing required details or has expired.");
        setStage("invalid");
      }
    };

    void run();
  }, []);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldown > 0) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      await sendResetPasswordEmail(email);
      setCooldown(RESEND_COOLDOWN_SEC);
      setStage("request_sent");
      toast.success("If an account exists, a reset link has been sent.");
    } catch (err) {
      const msg = formatAuthError(err);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || cooldown > 0) return;
    setSubmitting(true);
    try {
      await sendResetPasswordEmail(email);
      setCooldown(RESEND_COOLDOWN_SEC);
      toast.success("If an account exists, a fresh reset link has been sent.");
    } catch (err) {
      toast.error(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await completePasswordReset(password, verifiedEmail || undefined, true);
      setStage("success");
      toast.success("Password updated successfully");
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      if (/expired/i.test(raw)) {
        setStatusMessage(
          "Your reset session expired before saving. Please request a fresh reset link."
        );
        setStage("expired");
      } else if (/invalid.*token|invalid.*otp|session missing/i.test(raw)) {
        setStatusMessage(
          "Your reset link is no longer valid. Please request a fresh reset link."
        );
        setStage("invalid");
      } else {
        const msg = formatAuthError(err);
        setErrorMsg(msg);
        toast.error(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetToRequestForm = () => {
    setErrorMsg("");
    setStatusMessage("");
    setStage("request");
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(71,72,207,0.14),transparent_55%)]" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </Link>
          <Link href="/">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="gradient-border">
            {stage === "verifying" && (
              <CardContent className="py-12 flex flex-col items-center gap-3 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--accent)]" />
                <p className="text-sm font-medium">Validating reset link...</p>
                <p className="text-xs text-[var(--text-tertiary)]">
                  Checking security token securely.
                </p>
              </CardContent>
            )}

            {stage === "request" && (
              <>
                <CardHeader>
                  <CardTitle className="text-lg">Reset your password</CardTitle>
                  <CardDescription>
                    Enter your email and we&apos;ll send a secure reset link to choose a new password.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleRequestReset(e)} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="reset-email">Account Email</Label>
                      <Input
                        id="reset-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errorMsg) setErrorMsg("");
                        }}
                        required
                        autoComplete="email"
                      />
                    </div>
                    {errorMsg && (
                      <p className="text-xs text-red-400 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2">
                        {errorMsg}
                      </p>
                    )}
                    <Button type="submit" className="w-full" disabled={submitting || cooldown > 0}>
                      <Mail className="h-4 w-4" />
                      {submitting
                        ? "Sending..."
                        : cooldown > 0
                          ? `Wait ${cooldown}s`
                          : "Send Reset Link"}
                    </Button>
                  </form>
                </CardContent>
              </>
            )}

            {stage === "request_sent" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold">Check your inbox</h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    If an account exists for{" "}
                    <strong className="text-[var(--text-primary)]">{email}</strong>, a
                    password reset link has been sent. It expires automatically for your security.
                  </p>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Didn&apos;t see it? Check your spam or promotions folder.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    disabled={submitting || cooldown > 0}
                    onClick={() => void handleResend()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {submitting
                      ? "Sending..."
                      : cooldown > 0
                        ? `Resend available in ${cooldown}s`
                        : "Resend Reset Link"}
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="w-full">
                    <Link href="/login">Return to Sign In</Link>
                  </Button>
                  <button
                    type="button"
                    onClick={resetToRequestForm}
                    className="text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Try a different email
                  </button>
                </div>
              </CardContent>
            )}

            {stage === "enter_password" && (
              <>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[var(--accent)]" />
                    Choose a new password
                  </CardTitle>
                  <CardDescription>
                    Updating password for{" "}
                    <strong className="text-[var(--text-primary)]">
                      {verifiedEmail || "your account"}
                    </strong>
                    .
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleConfirmPassword(e)} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="new-pw">New Password</Label>
                      <div className="relative">
                        <Input
                          id="new-pw"
                          type={showPw ? "text" : "password"}
                          placeholder="At least 6 characters"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (errorMsg) setErrorMsg("");
                          }}
                          minLength={6}
                          required
                          autoComplete="new-password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw((v) => !v)}
                          aria-label={showPw ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirm-pw">Confirm New Password</Label>
                      <Input
                        id="confirm-pw"
                        type={showPw ? "text" : "password"}
                        placeholder="Re-enter your new password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorMsg) setErrorMsg("");
                        }}
                        minLength={6}
                        required
                        autoComplete="new-password"
                      />
                    </div>

                    {errorMsg && (
                      <p className="text-xs text-red-400 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2">
                        {errorMsg}
                      </p>
                    )}

                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? "Updating password..." : "Update Password"}
                    </Button>
                  </form>
                </CardContent>
              </>
            )}

            {stage === "expired" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
                  <Clock className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold">Reset link expired</h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {statusMessage ||
                      "For your security, password-reset links expire shortly after they are issued. Request a fresh link below."}
                  </p>
                </div>
                <Button type="button" className="w-full" onClick={resetToRequestForm}>
                  Request New Link
                </Button>
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <Link href="/login">Back to Sign In</Link>
                </Button>
              </CardContent>
            )}

            {stage === "invalid" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold">Invalid or already-used link</h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {statusMessage ||
                      "This reset link is no longer valid. It may have already been used or copied incorrectly."}
                  </p>
                </div>
                <Button type="button" className="w-full" onClick={resetToRequestForm}>
                  Request New Link
                </Button>
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <Link href="/login">Back to Sign In</Link>
                </Button>
              </CardContent>
            )}

            {stage === "success" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold">Password updated</h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Your password has been changed securely and a confirmation notice has been sent to your email.
                  </p>
                </div>
                <Button asChild className="w-full">
                  <Link href="/login">Sign In with New Password</Link>
                </Button>
              </CardContent>
            )}
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      }
    >
      <ResetPasswordInner />
    </React.Suspense>
  );
}
