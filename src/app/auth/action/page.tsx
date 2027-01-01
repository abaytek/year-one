"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { parseAuthCallbackParams } from "@/lib/supabase/auth-url";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function AuthActionRouterInner() {
  const router = useRouter();
  const [invalid, setInvalid] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = parseAuthCallbackParams(window.location.search, window.location.hash);

    if (params.error || params.errorCode) {
      const qs = new URLSearchParams();
      if (params.error) qs.set("error", params.error);
      if (params.errorCode) qs.set("error_code", params.errorCode);
      if (params.errorDescription) qs.set("error_description", params.errorDescription);
      const target = params.type === "recovery" ? "/reset-password" : "/verify-email";
      router.replace(`${target}?${qs.toString()}`);
      return;
    }

    if (params.tokenHash) {
      const qs = new URLSearchParams({ token_hash: params.tokenHash });
      if (params.type) qs.set("type", params.type);
      if (params.type === "recovery") {
        router.replace(`/reset-password?${qs.toString()}`);
      } else {
        router.replace(`/verify-email?${qs.toString()}`);
      }
      return;
    }

    if (params.code) {
      const qs = new URLSearchParams({ code: params.code });
      const target = params.type === "recovery" ? "/reset-password" : "/verify-email";
      router.replace(`${target}?${qs.toString()}`);
      return;
    }

    queueMicrotask(() => setInvalid(true));
  }, [router]);

  if (!invalid) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center px-4">
      <Card className="w-full max-w-md text-center">
        <CardContent className="py-8 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-semibold">Invalid action link</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              This link is missing required verification details or has expired.
            </p>
          </div>
          <Button asChild className="w-full">
            <Link href="/login">Return to Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AuthActionPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      }
    >
      <AuthActionRouterInner />
    </React.Suspense>
  );
}
