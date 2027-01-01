"use client";

import * as React from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useAchievements } from "./achievement-provider";
import {
  ACHIEVEMENT_DEFINITION_MAP,
  normalizeUsername,
  type CardTemplateId,
  type PublicProfileSettings,
} from "@/lib/achievements/definitions";
import {
  checkUsernameAvailability,
  saveAchievementPreferences,
  savePublicProfileSettings,
} from "@/lib/services/achievements.service";
import { CARD_TEMPLATES } from "./achievement-card-renderer";
import { AchievementBadge } from "./achievement-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function AchievementProfileSettings() {
  const { user, profile } = useAuth();
  const {
    publicProfile,
    preferences,
    unlocked,
    setPublicProfileLocal,
    setPreferencesLocal,
  } = useAchievements();

  const [draft, setDraft] = React.useState<PublicProfileSettings>(() => ({
    ...publicProfile,
    displayName: publicProfile.displayName || profile?.displayName || "",
  }));
  const [usernameStatus, setUsernameStatus] = React.useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [savingPrefs, setSavingPrefs] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const profileUrl =
    draft.username && origin ? `${origin}/u/${draft.username}` : "";

  // Debounced username availability check
  React.useEffect(() => {
    const raw = draft.username || "";
    if (!raw || raw === publicProfile.username) return;
    const handle = window.setTimeout(async () => {
      setUsernameStatus({ checking: true });
      const res = await checkUsernameAvailability(raw, user?.uid);
      setUsernameStatus({
        checking: false,
        available: res.available,
        message: res.available ? "Available" : res.error || "Already taken",
      });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [draft.username, publicProfile.username, user?.uid]);

  const toggleFeatured = (achievementId: string) => {
    setDraft((prev) => {
      const exists = prev.featuredAchievementIds.includes(achievementId);
      if (exists) {
        return {
          ...prev,
          featuredAchievementIds: prev.featuredAchievementIds.filter((x) => x !== achievementId),
        };
      }
      if (prev.featuredAchievementIds.length >= 6) {
        toast.info("You can feature up to 6 achievements.");
        return prev;
      }
      return {
        ...prev,
        featuredAchievementIds: [...prev.featuredAchievementIds, achievementId],
      };
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const saved = await savePublicProfileSettings(user.uid, draft);
      setPublicProfileLocal(saved);
      setDraft(saved);
      toast.success(
        saved.enabled
          ? "Public profile saved & live!"
          : "Profile preferences saved (currently private)."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePrefs = async (patch: Partial<typeof preferences>) => {
    if (!user) return;
    setSavingPrefs(true);
    try {
      const next = { ...preferences, ...patch };
      const saved = await saveAchievementPreferences(user.uid, next);
      setPreferencesLocal(saved);
      toast.success("Achievement preferences updated");
    } catch {
      toast.error("Could not update preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const copyProfileUrl = async () => {
    if (!profileUrl) return;
    await navigator.clipboard.writeText(profileUrl);
    setCopied(true);
    toast.success("Profile URL copied!");
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-6">
        <Card className="gradient-border">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {draft.enabled ? (
                    <Globe className="h-4 w-4 text-[var(--success)]" />
                  ) : (
                    <Lock className="h-4 w-4 text-[var(--text-tertiary)]" />
                  )}
                  Public Consistency Profile
                </CardTitle>
                <CardDescription>
                  Opt in to share a read-only showcase at{" "}
                  <code className="font-mono text-[11px]">/u/your-username</code>.
                </CardDescription>
              </div>
              <Switch
                checked={draft.enabled}
                onCheckedChange={(checked) => setDraft((p) => ({ ...p, enabled: checked }))}
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {draft.enabled && profileUrl && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--success)]/25 bg-[var(--success-soft)] px-3 py-2.5">
                <span className="flex-1 min-w-0 truncate text-xs font-mono text-[var(--text-primary)]">
                  {profileUrl}
                </span>
                <Button type="button" size="sm" variant="secondary" onClick={() => void copyProfileUrl()}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button asChild type="button" size="sm">
                  <a href={profileUrl} target="_blank" rel="noreferrer">
                    View
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pub-username">Username</Label>
                <Input
                  id="pub-username"
                  placeholder="your-handle"
                  value={draft.username ?? ""}
                  onChange={(e) => {
                    const v = normalizeUsername(e.target.value);
                    setDraft((p) => ({ ...p, username: v || null }));
                  }}
                />
                <div className="h-4 text-[11px] flex items-center gap-1.5">
                  {usernameStatus.checking && (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span className="text-[var(--text-tertiary)]">Checking...</span>
                    </>
                  )}
                  {!usernameStatus.checking && usernameStatus.message && (
                    <span
                      className={
                        usernameStatus.available
                          ? "text-[var(--success)]"
                          : "text-red-400"
                      }
                    >
                      {usernameStatus.message}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pub-display-name">Public Display Name</Label>
                <Input
                  id="pub-display-name"
                  placeholder="Alex Rivera"
                  value={draft.displayName}
                  onChange={(e) => setDraft((p) => ({ ...p, displayName: e.target.value }))}
                  maxLength={80}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pub-avatar">Profile Picture URL (optional)</Label>
              <Input
                id="pub-avatar"
                type="url"
                placeholder="https://..."
                value={draft.avatarUrl ?? ""}
                onChange={(e) => setDraft((p) => ({ ...p, avatarUrl: e.target.value || null }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pub-bio">Bio ({draft.bio.length}/280)</Label>
              <Textarea
                id="pub-bio"
                rows={3}
                maxLength={280}
                placeholder="Building consistency one day at a time."
                value={draft.bio}
                onChange={(e) => setDraft((p) => ({ ...p, bio: e.target.value }))}
              />
            </div>

            {/* Privacy Controls */}
            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <ShieldCheck className="h-4 w-4 text-[#a78bfa]" />
                Privacy Controls
              </div>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                Private journal entries, habit names, notes, reflections, email, and unshared achievements are{" "}
                <strong className="text-[var(--text-secondary)]">never</strong> exposed publicly.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    key: "showAchievements" as const,
                    label: "Show achievements",
                    desc: "Only achievements marked Public appear.",
                  },
                  {
                    key: "showContributionGraph" as const,
                    label: "Show contribution graph",
                    desc: "Daily intensity counts only (no task/habit titles).",
                  },
                  {
                    key: "showStreaks" as const,
                    label: "Show streak statistics",
                    desc: "Current & longest active streak counts.",
                  },
                  {
                    key: "showCompletedChallenges" as const,
                    label: "Show completed challenges",
                    desc: "Verified public certificates only.",
                  },
                  {
                    key: "showActiveChallenges" as const,
                    label: "Show active challenges",
                    desc: "Names & durations of active challenges.",
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium">{item.label}</p>
                      <p className="text-[10px] text-[var(--text-tertiary)]">{item.desc}</p>
                    </div>
                    <Switch
                      checked={draft[item.key]}
                      onCheckedChange={(v) => setDraft((p) => ({ ...p, [item.key]: v }))}
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Featured Achievements */}
            {unlocked.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Featured Achievements</span>
                  <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                    {draft.featuredAchievementIds.length}/6 selected
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {unlocked.map((rec) => {
                    const def = ACHIEVEMENT_DEFINITION_MAP.get(rec.achievementId);
                    if (!def) return null;
                    const selected = draft.featuredAchievementIds.includes(def.id);
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => toggleFeatured(def.id)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer",
                          selected
                            ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/12"
                            : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        <AchievementBadge icon={def.icon} theme={def.theme} rarity={def.rarity} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{def.name}</p>
                          <p className="text-[10px] text-[var(--text-tertiary)]">
                            {rec.isPublic ? "Public" : "Private (toggle to show)"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={savingProfile}>
                <Save className="h-4 w-4" />
                {savingProfile ? "Saving..." : "Save Profile & Privacy"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Achievement Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[#a78bfa]" />
            Celebration &amp; Sharing Defaults
          </CardTitle>
          <CardDescription>
            Customize how new achievements unlock and render in exports.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium">Unlock celebration modal</p>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                Show animated badge celebrations when achievements unlock (respects reduced motion).
              </p>
            </div>
            <Switch
              checked={preferences.celebrationsEnabled}
              disabled={savingPrefs}
              onCheckedChange={(v) => void handleUpdatePrefs({ celebrationsEnabled: v })}
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 cursor-pointer">
            <div>
              <p className="text-xs font-medium">Make new shareable badges public by default</p>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                Off by default for maximum privacy. You can always toggle individual items later.
              </p>
            </div>
            <Switch
              checked={preferences.defaultShareable}
              disabled={savingPrefs}
              onCheckedChange={(v) => void handleUpdatePrefs({ defaultShareable: v })}
            />
          </label>

          <div className="space-y-1.5 max-w-xs">
            <Label>Default Export Card Template</Label>
            <Select
              value={preferences.defaultCardTemplate}
              onValueChange={(v) =>
                void handleUpdatePrefs({ defaultCardTemplate: v as CardTemplateId })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CARD_TEMPLATES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label} ({t.ratio})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
