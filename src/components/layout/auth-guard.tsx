"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { Skeleton } from "@/components/ui/skeleton";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, configured } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [takingLong, setTakingLong] = React.useState(false);

  React.useEffect(() => {
    if (loading) return;
    if (!configured || !user) {
      router.replace("/login");
      return;
    }
    if (profile && !profile.onboardingCompleted && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [loading, configured, user, profile, pathname, router]);

  React.useEffect(() => {
    if (!loading || user) return;
    const timer = window.setTimeout(() => setTakingLong(true), 4000);
    return () => window.clearTimeout(timer);
  }, [loading, user]);

  // Once a user is known (from instant boot cache or live auth), NEVER unmount the shell
  if (!configured || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-28 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
          {takingLong && loading && (
            <div className="pt-2 text-center space-y-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Connection is taking longer than usual.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="text-xs font-medium text-[#a78bfa] hover:underline cursor-pointer"
              >
                Tap to retry
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
