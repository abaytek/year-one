"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { UserPlus, ArrowLeft } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  formatAuthError,
  registerWithEmail,
  signInWithGoogle,
} from "@/lib/supabase/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandLogo } from "@/components/brand/logo";
import { toast } from "sonner";

export default function SignupPage() {
  const { user, profile, loading, configured } = useAuth();
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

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
    try {
      const res = await registerWithEmail(email, password, name);
      if (res.requiresEmailVerification) {
        const qs = new URLSearchParams({
          email: email.trim().toLowerCase(),
          sent: res.verificationSent ? "1" : "0",
        });
        if (!res.verificationSent && res.verificationError) {
          qs.set("reason", res.verificationError);
        }
        router.replace(`/verify-email?${qs.toString()}`);
        return;
      }
      toast.success("Account created! Setting up your workspace...");
    } catch (err) {
      toast.error(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(53,184,121,0.08),transparent_55%)]" />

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
          <Card>
            <CardHeader className="space-y-1.5">
              <CardTitle className="text-lg">Create your free account</CardTitle>
              <CardDescription>
                Start tracking your goals, habits, and daily progress in minutes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!configured ? (
                <p className="text-xs text-amber-400">
                  Supabase environment variables are not configured yet. Visit{" "}
                  <Link href="/login" className="underline">
                    Login
                  </Link>{" "}
                  for setup instructions.
                </p>
              ) : (
                <>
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
                    Sign up with Google
                  </Button>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-[var(--border-subtle)]" />
                    </div>
                    <div className="relative flex justify-center text-[10px] uppercase">
                      <span className="bg-[var(--bg-card)] px-2 text-[var(--text-tertiary)]">
                        Or register with email
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-name">Full Name</Label>
                      <Input
                        id="signup-name"
                        type="text"
                        placeholder="Alex Rivera"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email">Email</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-password">Password (min. 6 characters)</Label>
                      <Input
                        id="signup-password"
                        type="password"
                        placeholder="Create a password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        minLength={6}
                        required
                        autoComplete="new-password"
                      />
                    </div>
                    <Button type="submit" className="w-full h-10" disabled={submitting}>
                      <UserPlus className="h-4 w-4" />
                      {submitting ? "Creating workspace..." : "Get Started"}
                    </Button>
                  </form>

                  <p className="text-center text-xs text-[var(--text-secondary)] pt-1">
                    Already have an account?{" "}
                    <Link href="/login" className="text-[var(--accent)] font-medium hover:underline">
                      Sign in
                    </Link>
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
