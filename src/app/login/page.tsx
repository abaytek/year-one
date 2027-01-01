"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { KeyRound, Terminal, ArrowLeft, AlertTriangle, MailCheck } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  formatAuthError,
  signInWithEmail,
  signInWithGoogle,
} from "@/lib/supabase/auth";
import { parseAuthCallbackParams, scrubAuthUrl } from "@/lib/supabase/auth-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandLogo } from "@/components/brand/logo";
import { toast } from "sonner";

export default function LoginPage() {
  const { user, profile, loading, configured } = useAuth();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [needsVerification, setNeedsVerification] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = parseAuthCallbackParams(window.location.search, window.location.hash);
    if (params.error || params.errorCode) {
      const msg =
        params.error === "auth_callback_failed"
          ? "Could not complete sign-in. Please try again."
          : params.errorDescription || "Sign-in could not be completed. Please try again.";
      scrubAuthUrl("/login");
      queueMicrotask(() => setErrorMsg(msg));
    }
  }, []);

  React.useEffect(() => {
    if (!loading && user && profile) {
      router.replace(profile.onboardingCompleted ? "/dashboard" : "/onboarding");
    }
  }, [loading, user, profile, router]);

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      toast.error(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setNeedsVerification(false);
    try {
      await signInWithEmail(email, password);
      toast.success("Welcome back");
    } catch (err) {
      const formatted = formatAuthError(err);
      setErrorMsg(formatted);
      if (/verify your email/i.test(formatted)) {
        setNeedsVerification(true);
      }
      toast.error(formatted);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(119,117,245,0.1),transparent_55%)]" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          <Link href="/">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          {!configured ? (
            <Card className="border-amber-500/30">
              <CardHeader>
                <div className="flex items-center gap-2 text-amber-400">
                  <Terminal className="h-4 w-4" />
                  <CardTitle className="text-amber-300">Supabase Setup Needed</CardTitle>
                </div>
                <CardDescription>
                  Copy <code className="font-mono">.env.example</code> to{" "}
                  <code className="font-mono">.env.local</code> and add your Supabase project credentials.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-[11px] font-mono text-[var(--text-secondary)] overflow-x-auto">
{`NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=`}
                </pre>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="space-y-1.5">
                <CardTitle className="text-lg">Sign in to Year One</CardTitle>
                <CardDescription>
                  Access your private goals, daily tracker, habits, and analytics workspace.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full h-10"
                  onClick={handleGoogle}
                  disabled={submitting}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  Continue with Google
                </Button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-[var(--border-subtle)]" />
                  </div>
                  <div className="relative flex justify-center text-[10px] uppercase">
                    <span className="bg-[var(--bg-card)] px-2 text-[var(--text-tertiary)]">
                      Or with email
                    </span>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">Password</Label>
                      <Link
                        href="/reset-password"
                        className="text-[11px] text-[var(--accent)] hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                    />
                  </div>
                  {errorMsg && (
                    <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 space-y-2">
                      <p className="text-xs text-red-400 flex items-start gap-2">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </p>
                      {needsVerification && email.trim() && (
                        <Link
                          href={`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)] hover:underline"
                        >
                          <MailCheck className="h-3.5 w-3.5" />
                          Resend verification email
                        </Link>
                      )}
                    </div>
                  )}
                  <Button type="submit" className="w-full h-10" disabled={submitting}>
                    <KeyRound className="h-4 w-4" />
                    {submitting ? "Signing in..." : "Sign In"}
                  </Button>
                </form>

                <p className="text-center text-xs text-[var(--text-secondary)] pt-1">
                  New to Year One?{" "}
                  <Link href="/signup" className="text-[var(--accent)] font-medium hover:underline">
                    Create an account
                  </Link>
                </p>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </div>
    </div>
  );
}
