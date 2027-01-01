import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Award, Calendar, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { getPublicVerificationById } from "@/lib/server/public-achievements";
import { AchievementBadge } from "@/components/achievements/achievement-badge";
import { BrandLogo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RARITY_META } from "@/lib/achievements/definitions";
import { formatDisplayDate } from "@/lib/utils";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ achievementId: string }>;
}): Promise<Metadata> {
  const { achievementId } = await params;
  const result = await getPublicVerificationById(achievementId);

  if (!result.found || !result.isPublic) {
    return {
      title: "Verification · Year One",
      description: "Verify authentic achievements and challenge completion certificates on Year One.",
    };
  }

  const holder = result.displayName ? `Awarded to ${result.displayName} · ` : "";
  return {
    title: `${result.title} (${result.status === "verified" ? "Verified" : "Revoked"})`,
    description: `${holder}${result.description || "Verified milestone on Year One."}`,
    openGraph: {
      title: `${result.title} — Year One Verified`,
      description: `${holder}${result.description || "Verified milestone on Year One."}`,
      type: "article",
      siteName: "Year One",
    },
    twitter: {
      card: "summary_large_image",
      title: `${result.title} — Year One Verified`,
      description: `${holder}${result.description || "Verified milestone on Year One."}`,
    },
  };
}

export default async function VerifyAchievementPage({
  params,
}: {
  params: Promise<{ achievementId: string }>;
}) {
  const { achievementId } = await params;
  const result = await getPublicVerificationById(achievementId);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(71,72,207,0.14),transparent_55%)]" />

      <div className="w-full max-w-lg relative z-10 space-y-6">
        <div className="flex items-center justify-center">
          <Link href="/">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <Card className="gradient-border overflow-hidden">
          {!result.found && (
            <CardContent className="py-12 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h1 className="text-lg font-semibold">Verification record not found</h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  This ID does not match any achievement or certificate issued by Year One.
                </p>
              </div>
              <Button asChild variant="secondary">
                <Link href="/">Visit Year One</Link>
              </Button>
            </CardContent>
          )}

          {result.found && !result.isPublic && (
            <CardContent className="py-12 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-500/15 text-[var(--text-secondary)]">
                <Lock className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h1 className="text-lg font-semibold">This achievement is private</h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  The owner has not enabled public verification for this record.
                </p>
              </div>
              <Button asChild variant="secondary">
                <Link href="/">Back to Home</Link>
              </Button>
            </CardContent>
          )}

          {result.found && result.isPublic && (
            <CardContent className="p-8 text-center space-y-5">
              <div className="flex justify-center">
                {result.status === "verified" ? (
                  <Badge
                    variant="outline"
                    className="bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/35 px-3 py-1"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                    Verified Authentic Completion
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="bg-red-500/15 text-red-400 border-red-500/35 px-3 py-1"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 mr-1.5" />
                    Revoked / Invalidated
                  </Badge>
                )}
              </div>

              <div className="flex justify-center py-1">
                <AchievementBadge
                  icon={result.icon || "trophy"}
                  theme={result.theme || "indigo"}
                  rarity={result.rarity || "common"}
                  unlocked={result.status === "verified"}
                  size="xl"
                  glow={result.status === "verified"}
                />
              </div>

              <div className="space-y-2">
                {result.rarity && (
                  <Badge variant="outline" className={RARITY_META[result.rarity].badgeClass}>
                    {RARITY_META[result.rarity].label}
                  </Badge>
                )}
                <h1 className="text-2xl font-semibold tracking-tight">{result.title}</h1>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-sm mx-auto">
                  {result.description}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 space-y-2.5 text-left text-xs">
                {result.displayName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-tertiary)]">Awarded to</span>
                    <span className="font-medium">
                      {result.username ? (
                        <Link href={`/u/${result.username}`} className="text-[#a78bfa] hover:underline">
                          {result.displayName} (@{result.username})
                        </Link>
                      ) : (
                        result.displayName
                      )}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Date issued
                  </span>
                  <span className="font-mono">
                    {result.issuedAt ? formatDisplayDate(result.issuedAt.slice(0, 10)) : "—"}
                  </span>
                </div>
                {result.challenge && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-tertiary)] flex items-center gap-1.5">
                        <Award className="h-3.5 w-3.5" />
                        Challenge
                      </span>
                      <span className="font-medium">{result.challenge.name}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-tertiary)] flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified days
                      </span>
                      <span className="font-mono">
                        {result.challenge.completedDays}/{result.challenge.durationDays} days
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-tertiary)]">Period</span>
                      <span className="font-mono">
                        {result.challenge.startDate} &rarr; {result.challenge.completionDate}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <span className="text-[var(--text-tertiary)]">Verification ID</span>
                  <span className="font-mono text-[11px]">{result.publicId}</span>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {result.username && (
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/u/${result.username}`}>View Public Profile</Link>
                  </Button>
                )}
                <Button asChild size="sm">
                  <Link href="/signup">Start Your Year One</Link>
                </Button>
              </div>
            </CardContent>
          )}
        </Card>

        <p className="text-center text-[11px] text-[var(--text-tertiary)]">
          Verified server-side by Year One · Zero private user data exposed.
        </p>
      </div>
    </div>
  );
}
