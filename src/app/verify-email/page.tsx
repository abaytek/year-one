"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  formatAuthError,
  resendVerificationEmailByAddress,
  verifyActionToken,
} from "@/lib/supabase/auth";
import {
  classifyAuthCallbackError,
  friendlyCallbackError,
  normalizeVerifyOtpType,
  parseAuthCallbackParams,
  scrubAuthUrl,
} from "@/lib/supabase/auth-url";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

type VerifyStage =
  | "verifying"
  | "success"
  | "already_verified"
  | "expired"
  | "invalid"
  | "waiting";

const RESEND_COOLDOWN_SEC = 60;

function VerifyEmailInner() {
  const { user, profile, refreshProfile } = useAuth();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const sentParam = searchParams.get("sent");
  const reasonParam = searchParams.get("reason") || "";

  const [stage, setStage] = React.useState<VerifyStage>("verifying");
  const [statusMessage, setStatusMessage] = React.useState<string>("");
  const [resendEmailDraft, setResendEmailDraft] = React.useState<string | null>(
    initialEmail || null
  );
  const resendEmail = resendEmailDraft ?? user?.email ?? "";
  const [resending, setResending] = React.useState(false);
  const [resendError, setResendError] = React.useState("");
  const [resendSuccess, setResendSuccess] = React.useState("");
  const [cooldown, setCooldown] = React.useState<number>(sentParam === "1" ? RESEND_COOLDOWN_SEC : 0);

  const handledRef = React.useRef(false);

  // Countdown for resend button cooldown
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  React.useEffect(() => {
    if (handledRef.current || typeof window === "undefined") return;
    handledRef.current = true;

    const params = parseAuthCallbackParams(window.location.search, window.location.hash);
    if (params.email) {
      queueMicrotask(() => setResendEmailDraft(params.email));
    }

    const notifyVerified = (email: string | null | undefined, name?: string | null) => {
      if (!email) return;
      void fetch("/api/auth/send-security-notice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, event: "email_verified" }),
      }).catch(() => {});
      void fetch("/api/auth/send-welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: name || undefined }),
      }).catch(() => {});
    };

    const run = async () => {
      const supabase = getSupabaseBrowser();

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
          "verify"
        );
        scrubAuthUrl("/verify-email", params.email ? { email: params.email } : undefined);

        // Edge case: user already verified earlier (e.g. double-click or email scanner)
        if (supabase) {
          const { data } = await supabase.auth.getUser();
          if (data.user?.email_confirmed_at) {
            await refreshProfile().catch(() => {});
            setStage("already_verified");
            return;
          }
        }

        setStatusMessage(message);
        setStage(kind);
        return;
      }

      // 2. Direct token_hash verification (Google SMTP / Supabase custom template)
      if (params.tokenHash) {
        const otpType = normalizeVerifyOtpType(params.type);
        try {
          const verifiedUser = await verifyActionToken(params.tokenHash, otpType);
          scrubAuthUrl("/verify-email");
          notifyVerified(verifiedUser?.email, verifiedUser?.displayName);
          await refreshProfile().catch(() => {});
          setStage("success");
          toast.success("Email verified successfully!");
        } catch (err: unknown) {
          scrubAuthUrl("/verify-email", params.email ? { email: params.email } : undefined);

          if (supabase) {
            const { data } = await supabase.auth.getUser();
            if (data.user?.email_confirmed_at) {
              await refreshProfile().catch(() => {});
              setStage("already_verified");
              return;
            }
          }

          const raw = err instanceof Error ? err.message : "";
          const isExpired = /expired/i.test(raw);
          setStatusMessage(
            isExpired
              ? "This verification link has expired or has already been used. Request a fresh link below."
              : "This verification link is invalid or has already been used. Request a fresh link below."
          );
          setStage(isExpired ? "expired" : "invalid");
        }
        return;
      }

      // 3. PKCE code exchange redirect (`?code=...`)
      if (params.code && supabase) {
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
          scrubAuthUrl("/verify-email");
          if (error) {
            const isExpired = /expired|invalid/i.test(error.message);
            setStatusMessage(
              isExpired
                ? "This verification link has expired or has already been used. Request a fresh link below."
                : error.message
            );
            setStage(/expired/i.test(error.message) ? "expired" : "invalid");
            return;
          }
          notifyVerified(
            data.user?.email,
            (data.user?.user_metadata?.full_name as string) || null
          );
          await refreshProfile().catch(() => {});
          setStage("success");
          toast.success("Email verified successfully!");
        } catch {
          scrubAuthUrl("/verify-email");
          setStatusMessage("We could not complete email verification. Please request a new link.");
          setStage("invalid");
        }
        return;
      }

      // 4. Implicit hash tokens (`#access_token=...&refresh_token=...`)
      if (params.accessToken && params.refreshToken && supabase) {
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: params.accessToken,
            refresh_token: params.refreshToken,
          });
          scrubAuthUrl("/verify-email");
          if (error) {
            setStatusMessage("This verification link is invalid or has expired.");
            setStage(/expired/i.test(error.message) ? "expired" : "invalid");
            return;
          }
          notifyVerified(
            data.user?.email,
            (data.user?.user_metadata?.full_name as string) || null
          );
          await refreshProfile().catch(() => {});
          setStage("success");
          toast.success("Email verified successfully!");
        } catch {
          scrubAuthUrl("/verify-email");
          setStatusMessage("We could not complete email verification. Please request a new link.");
          setStage("invalid");
        }
        return;
      }

      // 5. No token/error in URL — check whether the signed-in user is already verified
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data.user?.email_confirmed_at) {
          setStage("already_verified");
          return;
        }
        if (data.user?.email && !params.email) {
          setResendEmailDraft(data.user.email);
        }
      }

      if (sentParam === "0" && reasonParam) {
        setResendError(reasonParam);
      }
      setStage("waiting");
    };

    void run();
  }, [refreshProfile, sentParam, reasonParam]);

  const handleResend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const target = (resendEmail || user?.email || "").trim().toLowerCase();
    if (!target || !target.includes("@")) {
      setResendError("Please enter a valid email address.");
      return;
    }
    if (cooldown > 0) return;

    setResending(true);
    setResendError("");
    setResendSuccess("");
    try {
      const result = await resendVerificationEmailByAddress(
        target,
        user?.displayName || undefined
      );
      if (result.alreadyVerified) {
        setStage("already_verified");
        toast.success("Your email is already verified!");
        return;
      }
      setCooldown(RESEND_COOLDOWN_SEC);
      setResendSuccess(`A fresh verification link has been sent to ${target}.`);
      toast.success("Verification email sent!");
    } catch (err) {
      const msg = formatAuthError(err);
      setResendError(msg);
      toast.error(msg);
    } finally {
      setResending(false);
    }
  };

  const nextHref = user
    ? profile?.onboardingCompleted
      ? "/dashboard"
      : "/onboarding"
    : "/login";

  const nextLabel = user
    ? profile?.onboardingCompleted
      ? "Go to Dashboard"
      : "Continue Setup"
    : "Sign In to Year One";

  const renderResendForm = (buttonLabel: string, variant: "default" | "secondary" = "default") => (
    <form onSubmit={(e) => void handleResend(e)} className="space-y-3 text-left pt-1">
      <div className="space-y-1.5">
        <Label htmlFor="resend-verify-email" className="text-xs">
          Email address
        </Label>
        <Input
          id="resend-verify-email"
          type="email"
          placeholder="you@example.com"
          value={resendEmail}
          onChange={(e) => {
            setResendEmailDraft(e.target.value);
            if (resendError) setResendError("");
          }}
          required
          autoComplete="email"
        />
      </div>
      {resendError && (
        <p className="text-xs text-red-400 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2">
          {resendError}
        </p>
      )}
      {resendSuccess && (
        <p className="text-xs text-[var(--success)] rounded-lg border border-[var(--success)]/25 bg-[var(--success-soft)] px-3 py-2">
          {resendSuccess}
        </p>
      )}
      <Button
        type="submit"
        variant={variant}
        className="w-full"
        disabled={resending || cooldown > 0}
      >
        {resending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        {resending
          ? "Sending..."
          : cooldown > 0
            ? `Resend available in ${cooldown}s`
            : buttonLabel}
      </Button>
    </form>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(98,149,67,0.1),transparent_55%)]" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href={user ? "/dashboard" : "/login"}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {user ? "Back to dashboard" : "Back to sign in"}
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
                <p className="text-sm font-medium">Verifying your email...</p>
                <p className="text-xs text-[var(--text-tertiary)]">
                  Validating confirmation token securely.
                </p>
              </CardContent>
            )}

            {(stage === "success" || stage === "already_verified") && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-base font-semibold">
                    {stage === "success" ? "Email verified" : "Email already verified"}
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {stage === "success"
                      ? "Your email address is confirmed and your Year One workspace is ready."
                      : "This email address has already been confirmed. You can jump right into your workspace."}
                  </p>
                </div>
                <Button asChild className="w-full">
                  <Link href={nextHref}>{nextLabel}</Link>
                </Button>
              </CardContent>
            )}

            {stage === "expired" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
                  <Clock className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-base font-semibold">Verification link expired</h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {statusMessage ||
                      "This confirmation link has expired or has already been used. Request a fresh link below."}
                  </p>
                </div>
                {renderResendForm("Send New Verification Link")}
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <Link href="/login">Return to Sign In</Link>
                </Button>
              </CardContent>
            )}

            {stage === "invalid" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-base font-semibold">Verification link invalid</h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {statusMessage ||
                      "This link could not be verified. It may have already been used or copied partially."}
                  </p>
                </div>
                {renderResendForm("Send New Verification Link")}
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <Link href="/login">Return to Sign In</Link>
                </Button>
              </CardContent>
            )}

            {stage === "waiting" && (
              <CardContent className="space-y-4 text-center py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  {sentParam === "1" ? (
                    <MailCheck className="h-6 w-6" />
                  ) : (
                    <Mail className="h-6 w-6" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-base font-semibold">Check your inbox</h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {resendEmail ? (
                      <>
                        We sent a confirmation link to{" "}
                        <strong className="text-[var(--text-primary)]">{resendEmail}</strong>. Open
                        the email and click the button to activate your account.
                      </>
                    ) : (
                      "Enter your email address below to receive a fresh verification link."
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Didn&apos;t see it? Check your spam or promotions folder.
                  </p>
                </div>
                {renderResendForm("Resend Verification Email", "secondary")}
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <Link href={user ? "/dashboard" : "/login"}>
                    {user ? "Continue to Dashboard" : "Back to Sign In"}
                  </Link>
                </Button>
              </CardContent>
            )}
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      }
    >
      <VerifyEmailInner />
    </React.Suspense>
  );
}
