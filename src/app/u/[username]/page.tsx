import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, CalendarCheck2, Flame, ShieldCheck, Trophy } from "lucide-react";
import { getPublicProfileByUsername } from "@/lib/server/public-achievements";
import { AchievementBadge } from "@/components/achievements/achievement-badge";
import { UnifiedContributionGraph } from "@/components/achievements/unified-contribution-graph";
import { BrandLogo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RARITY_META } from "@/lib/achievements/definitions";
import { formatDisplayDate, getTodayKey } from "@/lib/utils";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const data = await getPublicProfileByUsername(username);
  if (!data.found || !data.profile) {
    return { title: "Profile Not Found" };
  }
  const desc =
    data.profile.bio ||
    `${data.profile.displayName}'s verified consistency profile and achievements on Year One.`;
  return {
    title: `${data.profile.displayName} (@${data.profile.username})`,
    description: desc,
    openGraph: {
      title: `${data.profile.displayName} (@${data.profile.username}) · Year One`,
      description: desc,
      type: "profile",
      siteName: "Year One",
    },
    twitter: {
      card: "summary_large_image",
      title: `${data.profile.displayName} (@${data.profile.username})`,
      description: desc,
    },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const data = await getPublicProfileByUsername(username);
  if (!data.found || !data.profile || !data.stats) {
    notFound();
  }

  const { profile, stats } = data;
  const todayKey = getTodayKey("UTC");
  const initials = profile.displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] relative">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_at_top,rgba(71,72,207,0.14),transparent_65%)]" />

      <header className="relative z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/">
            <BrandLogo size="sm" />
          </Link>
          <Button asChild size="sm" variant="secondary">
            <Link href="/signup">Build Your Profile</Link>
          </Button>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 py-10 space-y-8">
        {/* Profile Header */}
        <Card className="gradient-border">
          <CardContent className="p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className="h-20 w-20 rounded-2xl object-cover ring-2 ring-[#8B5CF6]/40 shrink-0"
              />
            ) : (
              <div className="h-20 w-20 rounded-2xl bg-[linear-gradient(135deg,#1919B6,#4748CF,#8B5CF6)] flex items-center justify-center text-2xl font-bold text-white shrink-0">
                {initials || "YO"}
              </div>
            )}

            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{profile.displayName}</h1>
                <span className="text-sm font-mono text-[var(--text-tertiary)]">
                  @{profile.username}
                </span>
              </div>
              {profile.bio && (
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                  {profile.bio}
                </p>
              )}
              <p className="text-[11px] font-mono text-[var(--text-tertiary)]">
                Member since {formatDisplayDate(profile.memberSince.slice(0, 10))}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {profile.showAchievements && (
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] uppercase text-[var(--text-tertiary)] flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  Achievements
                </p>
                <p className="text-2xl font-mono font-semibold mt-1">{stats.achievementCount}</p>
              </CardContent>
            </Card>
          )}
          {profile.showCompletedChallenges && (
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] uppercase text-[var(--text-tertiary)] flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-[#a78bfa]" />
                  Completed Challenges
                </p>
                <p className="text-2xl font-mono font-semibold mt-1">
                  {stats.completedChallengesCount}
                </p>
              </CardContent>
            </Card>
          )}
          {profile.showStreaks && (
            <>
              <Card>
                <CardContent className="p-4">
                  <p className="text-[11px] uppercase text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    Current Streak
                  </p>
                  <p className="text-2xl font-mono font-semibold mt-1">{stats.currentStreak}d</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-[11px] uppercase text-[var(--text-tertiary)] flex items-center gap-1.5">
                    <CalendarCheck2 className="h-3.5 w-3.5 text-[var(--success)]" />
                    Longest Streak
                  </p>
                  <p className="text-2xl font-mono font-semibold mt-1">{stats.longestStreak}d</p>
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Public Contribution Graph (anonymous counts only) */}
        {profile.showContributionGraph && data.contributionDays && data.contributionDays.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Consistency Graph</h2>
            <UnifiedContributionGraph
              preAggregatedDays={data.contributionDays}
              todayKey={todayKey}
              readOnly
              showStats={false}
              showFilters={false}
            />
          </section>
        )}

        {/* Featured Achievements */}
        {profile.showAchievements && data.featuredAchievements && data.featuredAchievements.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Featured Achievements</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {data.featuredAchievements.map((a) => (
                <Link key={a.publicId} href={`/verify/${a.publicId}`}>
                  <Card className="h-full gradient-border hover:border-[#8B5CF6]/55 transition-colors">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <AchievementBadge icon={a.icon} theme={a.theme} rarity={a.rarity} glow />
                        <Badge variant="outline" className={RARITY_META[a.rarity].badgeClass}>
                          {RARITY_META[a.rarity].label}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold">{a.name}</p>
                        <p className="text-xs text-[var(--text-secondary)]">{a.description}</p>
                      </div>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)] flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3 text-[var(--success)]" />
                        Verified · {formatDisplayDate(a.unlockedAt.slice(0, 10))}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Completed Challenges */}
        {profile.showCompletedChallenges && data.completedChallenges && data.completedChallenges.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Verified Challenges</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {data.completedChallenges.map((c) => (
                <Link key={c.certificateCode} href={`/verify/${c.certificateCode}`}>
                  <Card className="hover:border-amber-400/45 transition-colors">
                    <CardContent className="p-4 flex items-center gap-3.5">
                      <AchievementBadge icon={c.icon} theme="gold" rarity="legendary" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{c.name}</p>
                        <p className="text-xs text-[var(--text-secondary)] font-mono">
                          {c.completedDays}/{c.durationDays} days · {c.completionDate}
                        </p>
                      </div>
                      <Badge variant="outline" className="bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/30 text-[10px]">
                        Verified
                      </Badge>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Active Challenges */}
        {profile.showActiveChallenges && data.activeChallenges && data.activeChallenges.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Active Challenges</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {data.activeChallenges.map((c, idx) => (
                <Card key={`${c.name}-${idx}`}>
                  <CardHeader className="p-4">
                    <CardTitle className="text-sm">{c.name}</CardTitle>
                    <CardDescription className="font-mono text-[11px]">
                      {c.durationDays} days · Started {c.startDate}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </section>
        )}

        <footer className="pt-8 border-t border-[var(--border-subtle)] text-center text-[11px] text-[var(--text-tertiary)]">
          Public consistency profile powered by <strong className="text-[var(--text-secondary)]">Year One</strong> · Private journals, notes, and unshared data are never displayed.
        </footer>
      </main>
    </div>
  );
}
