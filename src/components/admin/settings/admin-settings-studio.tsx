"use client";

import * as React from "react";
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  Megaphone,
  Palette,
  Plus,
  Rocket,
  Save,
  Settings,
  Snowflake,
  Sparkles,
  Trash2,
  Undo2,
  Wrench,
} from "lucide-react";
import {
  BANNER_PLACEMENT_META,
  BANNER_TYPE_META,
  DEFAULT_EXPERIENCE_SETTINGS,
  EMPTY_SCHEDULE,
  GRADIENT_PRESETS,
  HOLIDAY_PRESETS,
  type AnnouncementBannerConfig,
  type BannerPlacement,
  type BannerType,
  type BannerVisibility,
  type DecorationsConfig,
  type HolidayPresetId,
  type SeasonalCampaign,
  type UnifiedExperienceSettings,
} from "@/lib/experience/types";
import { evaluateScheduleStatus } from "@/lib/experience/resolver";
import { LivePreviewPanel } from "./live-preview-panel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TimeZoneSelector } from "@/components/ui/timezone-selector";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, generateId } from "@/lib/utils";
import { toast } from "sonner";

export function AdminSettingsStudio() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [migrationReady, setMigrationReady] = React.useState(true);
  const [canManageCore, setCanManageCore] = React.useState(true);
  const [hasDraft, setHasDraft] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("general");
  const [settings, setSettings] = React.useState<UnifiedExperienceSettings>(
    DEFAULT_EXPERIENCE_SETTINGS
  );
  const [selectedBannerId, setSelectedBannerId] = React.useState<string | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/settings");
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          migrationReady?: boolean;
          canManageCoreSettings?: boolean;
          settings?: UnifiedExperienceSettings;
          draft?: Partial<UnifiedExperienceSettings> | null;
        };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setError(json.error || "Forbidden: Administrator access required.");
          return;
        }
        setMigrationReady(json.migrationReady !== false);
        setCanManageCore(json.canManageCoreSettings !== false);
        if (json.settings) {
          const merged = json.draft
            ? { ...json.settings, ...json.draft }
            : json.settings;
          setSettings(merged);
          setHasDraft(Boolean(json.draft));
          if (!json.canManageCoreSettings) setActiveTab("banners");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = async (mode: "draft" | "publish" | "discard_draft") => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, settings }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; version?: number };
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Could not save settings.");
        return;
      }
      if (mode === "draft") {
        setHasDraft(true);
        toast.success("Saved as draft — live site unchanged");
      } else if (mode === "publish") {
        setHasDraft(false);
        toast.success(`Published live (v${json.version ?? 1})!`);
      } else {
        setHasDraft(false);
        toast.success("Draft discarded — reload to view published settings");
      }
    } finally {
      setSaving(false);
    }
  };

  // Banner CRUD helpers
  const addBanner = (presetType: BannerType = "general") => {
    const meta = BANNER_TYPE_META[presetType];
    const b: AnnouncementBannerConfig = {
      id: generateId("bnr"),
      title: presetType === "promotional" ? "Special Challenge Spotlight" : "New Announcement",
      description: "",
      type: presetType,
      badgeText: meta.defaultBadge,
      ctaText: "",
      ctaUrl: "",
      icon: "sparkles",
      backgroundImage: "",
      gradient: meta.defaultGradient,
      textColor: "#FFFFFF",
      visibility: presetType === "promotional" ? "landing" : "all",
      placement: presetType === "promotional" ? "floating_bottom" : "top_bar",
      priority: 10,
      dismissible: true,
      allowMultiple: false,
      enabled: true,
      status: "published",
      schedule: { ...EMPTY_SCHEDULE, timezone: settings.defaultTimezone },
      updatedAt: new Date().toISOString(),
    };
    setSettings((p) => ({ ...p, banners: [b, ...p.banners] }));
    setSelectedBannerId(b.id);
  };

  const updateBanner = (id: string, patch: Partial<AnnouncementBannerConfig>) => {
    setSettings((p) => ({
      ...p,
      banners: p.banners.map((b) =>
        b.id === id ? { ...b, ...patch, updatedAt: new Date().toISOString() } : b
      ),
    }));
  };

  const deleteBanner = (id: string) => {
    setSettings((p) => ({ ...p, banners: p.banners.filter((b) => b.id !== id) }));
    if (selectedBannerId === id) setSelectedBannerId(null);
  };

  // Holiday campaign helpers
  const addCampaignFromPreset = (presetId: HolidayPresetId) => {
    const preset = HOLIDAY_PRESETS.find((p) => p.id === presetId) ?? HOLIDAY_PRESETS[0];
    const c: SeasonalCampaign = {
      id: generateId("cmp"),
      name: preset.label,
      description: preset.description,
      preset: preset.id,
      enabled: true,
      manualOverride: "auto",
      priority: 20,
      schedule: { ...EMPTY_SCHEDULE, timezone: settings.defaultTimezone },
      themeLabel: preset.label,
      primaryGradient: preset.primaryGradient,
      accentEmoji: preset.accentEmoji,
      enableSnow: preset.enableSnow,
      snowStyle: preset.snowStyle,
      enableConfetti: preset.enableConfetti,
      enableDecorations: preset.seasonalPattern !== "none",
      seasonalPattern: preset.seasonalPattern,
    };
    setSettings((p) => ({ ...p, seasonalCampaigns: [c, ...p.seasonalCampaigns] }));
    setSelectedCampaignId(c.id);
  };

  const updateCampaign = (id: string, patch: Partial<SeasonalCampaign>) => {
    setSettings((p) => ({
      ...p,
      seasonalCampaigns: p.seasonalCampaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const deleteCampaign = (id: string) => {
    setSettings((p) => ({
      ...p,
      seasonalCampaigns: p.seasonalCampaigns.filter((c) => c.id !== id),
    }));
    if (selectedCampaignId === id) setSelectedCampaignId(null);
  };

  if (loading) {
    return <p className="text-xs text-[var(--text-tertiary)]">Loading admin settings...</p>;
  }
  if (error) {
    return (
      <Card className="border-red-500/30">
        <CardContent className="py-8 text-xs text-red-400">{error}</CardContent>
      </Card>
    );
  }

  const editingBanner = settings.banners.find((b) => b.id === selectedBannerId) ?? null;
  const editingCampaign =
    settings.seasonalCampaigns.find((c) => c.id === selectedCampaignId) ?? null;

  const scheduleRows = [
    ...settings.banners.map((b) => ({
      id: b.id,
      kind: "Banner",
      name: b.title,
      enabled: b.enabled,
      schedule: b.schedule,
      status: evaluateScheduleStatus(b.schedule),
    })),
    ...settings.seasonalCampaigns.map((c) => ({
      id: c.id,
      kind: "Holiday",
      name: `${c.accentEmoji} ${c.name}`,
      enabled: c.enabled,
      schedule: c.schedule,
      status:
        c.manualOverride === "force_on"
          ? ("active" as const)
          : c.manualOverride === "force_off"
            ? ("expired" as const)
            : evaluateScheduleStatus(c.schedule),
    })),
    {
      id: "maintenance",
      kind: "Maintenance",
      name: settings.maintenance.title || "Maintenance Mode",
      enabled: settings.maintenance.manualMode !== "off",
      schedule: settings.maintenance.schedule,
      status:
        settings.maintenance.manualMode === "on"
          ? ("active" as const)
          : settings.maintenance.manualMode === "off"
            ? ("expired" as const)
            : evaluateScheduleStatus(settings.maintenance.schedule),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Publish Action Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <Settings className="h-6 w-6 text-[#a78bfa]" />
            <span className="text-gradient">Settings &amp; Seasonal Studio</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Control branding, announcement banners, holiday campaigns, snow/confetti effects, and maintenance — live preview never publishes automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {settings.maintenance.manualMode === "on" || settings.maintenance.enabled ? (
            <Badge variant="outline" className="border-red-500/45 bg-red-500/15 text-red-300 text-[10px] font-mono">
              MAINTENANCE ON
            </Badge>
          ) : (
            <Badge variant="outline" className="border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)] text-[10px] font-mono">
              SITE LIVE
            </Badge>
          )}
          {hasDraft && (
            <>
              <Badge variant="outline" className="border-amber-400/45 bg-amber-500/10 text-amber-300 text-[10px]">
                Draft loaded
              </Badge>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={saving}
                onClick={() => void persist("discard_draft")}
              >
                <Undo2 className="h-3.5 w-3.5" />
                Discard
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={saving}
            onClick={() => void persist("draft")}
          >
            <Save className="h-3.5 w-3.5" />
            Save as Draft
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={() => void persist("publish")}
          >
            <Rocket className="h-3.5 w-3.5" />
            {saving ? "Publishing..." : "Publish Live"}
          </Button>
        </div>
      </div>

      {!migrationReady && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          Run <code className="font-mono">supabase/migrations/0004_seasonal_experience.sql</code> in Supabase SQL Editor to persist banners, seasonal campaigns, visual effects, and drafts.
        </p>
      )}

      {/* Main Split: 6-Tab Editor + Sticky Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6 items-start">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1 w-full justify-start">
            {canManageCore && (
              <TabsTrigger value="general" className="text-xs gap-1.5">
                <Settings className="h-3.5 w-3.5" />
                General
              </TabsTrigger>
            )}
            {canManageCore && (
              <TabsTrigger value="appearance" className="text-xs gap-1.5">
                <Palette className="h-3.5 w-3.5" />
                Appearance
              </TabsTrigger>
            )}
            <TabsTrigger value="banners" className="text-xs gap-1.5">
              <Megaphone className="h-3.5 w-3.5" />
              Banners ({settings.banners.length})
            </TabsTrigger>
            <TabsTrigger value="seasonal" className="text-xs gap-1.5">
              <Snowflake className="h-3.5 w-3.5" />
              Seasonal &amp; Effects
            </TabsTrigger>
            {canManageCore && (
              <TabsTrigger value="maintenance" className="text-xs gap-1.5">
                <Wrench className="h-3.5 w-3.5" />
                Maintenance
              </TabsTrigger>
            )}
            <TabsTrigger value="schedule" className="text-xs gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              Scheduling
            </TabsTrigger>
          </TabsList>

          {/* 1. GENERAL */}
          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">General Settings</CardTitle>
                <CardDescription className="text-xs">Core identity, registration, and timezone defaults.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Application Name</Label>
                    <Input value={settings.appName} onChange={(e) => setSettings((p) => ({ ...p, appName: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tagline</Label>
                    <Input value={settings.tagline} onChange={(e) => setSettings((p) => ({ ...p, tagline: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <Label>Default Timezone</Label>
                  <TimeZoneSelector
                    value={settings.defaultTimezone}
                    onChange={(tz) => setSettings((p) => ({ ...p, defaultTimezone: tz }))}
                  />
                </div>
                <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs cursor-pointer">
                  <div>
                    <p className="font-medium">Open Registration</p>
                    <p className="text-[11px] text-[var(--text-tertiary)]">Allow new users to create accounts.</p>
                  </div>
                  <Switch
                    checked={settings.registrationEnabled}
                    onCheckedChange={(v) => setSettings((p) => ({ ...p, registrationEnabled: v }))}
                  />
                </label>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 2. APPEARANCE & BRANDING */}
          <TabsContent value="appearance">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Appearance &amp; Gradients</CardTitle>
                <CardDescription className="text-xs">Customize brand gradients using Year One tokens.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Custom Logo URL (optional)</Label>
                  <Input
                    placeholder="https://..."
                    value={settings.logoUrl}
                    onChange={(e) => setSettings((p) => ({ ...p, logoUrl: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Primary Gradient Presets</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {GRADIENT_PRESETS.map((gp) => (
                      <button
                        key={gp.label}
                        type="button"
                        onClick={() =>
                          setSettings((p) => ({
                            ...p,
                            appearance: { ...p.appearance, primaryGradient: gp.value },
                          }))
                        }
                        className="rounded-xl border border-[var(--border-subtle)] p-2 text-left hover:border-[var(--border-strong)] cursor-pointer space-y-1.5"
                      >
                        <div className="h-7 rounded-lg" style={{ background: gp.value }} />
                        <p className="text-[10px] font-medium truncate">{gp.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Primary Gradient CSS</Label>
                  <Input
                    value={settings.appearance.primaryGradient}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        appearance: { ...p.appearance, primaryGradient: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Secondary Gradient CSS</Label>
                  <Input
                    value={settings.appearance.secondaryGradient}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        appearance: { ...p.appearance, secondaryGradient: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Background Ambient Intensity ({settings.appearance.gradientIntensity}%)</Label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.appearance.gradientIntensity}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        appearance: { ...p.appearance, gradientIntensity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#8B5CF6]"
                  />
                </div>
                <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs cursor-pointer">
                  <div>
                    <p className="font-medium">Animated Ambient Gradient</p>
                    <p className="text-[11px] text-[var(--text-tertiary)]">Automatically disabled under reduced motion.</p>
                  </div>
                  <Switch
                    checked={settings.appearance.animatedGradient}
                    onCheckedChange={(v) =>
                      setSettings((p) => ({
                        ...p,
                        appearance: { ...p.appearance, animatedGradient: v },
                      }))
                    }
                  />
                </label>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 3. ANNOUNCEMENT BANNERS & PROMOS */}
          <TabsContent value="banners" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Quick Create by Banner Type</CardTitle>
                <CardDescription className="text-xs">
                  Choose a banner type to start with tailored colors, badges, and placement. Highest-priority active banner wins unless &ldquo;Allow multiple&rdquo; is enabled.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(Object.keys(BANNER_TYPE_META) as BannerType[]).map((t) => {
                  const meta = BANNER_TYPE_META[t];
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addBanner(t)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)] p-2.5 text-left transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <Badge variant="outline" className={cn("text-[9px]", meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                        <Plus className="h-3 w-3 text-[var(--text-tertiary)]" />
                      </div>
                      <p className="text-[10px] text-[var(--text-tertiary)] line-clamp-1">
                        {meta.description}
                      </p>
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <div className="space-y-2">
              {settings.banners.length === 0 ? (
                <Card><CardContent className="py-8 text-center text-xs text-[var(--text-tertiary)]">No banners or promos yet. Pick a type above to create one.</CardContent></Card>
              ) : (
                (() => {
                  const topActiveId = [...settings.banners]
                    .filter((x) => x.enabled && x.status === "published")
                    .sort((a, b) => (b.priority || 0) - (a.priority || 0))[0]?.id;

                  return settings.banners.map((b) => {
                    const tMeta = BANNER_TYPE_META[b.type] ?? BANNER_TYPE_META.general;
                    const pMeta = BANNER_PLACEMENT_META[b.placement || "top_bar"];
                    const isWinner = b.id === topActiveId;
                    return (
                      <div
                        key={b.id}
                        onClick={() => setSelectedBannerId(b.id)}
                        className={cn(
                          "rounded-xl border p-3 cursor-pointer transition-colors flex items-center justify-between gap-3",
                          selectedBannerId === b.id
                            ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/10"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="h-9 w-2.5 rounded-full shrink-0"
                            style={{ background: b.gradient || tMeta.defaultGradient }}
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold truncate">{b.title}</span>
                              <Badge variant="outline" className={cn("text-[9px]", tMeta.badgeClass)}>
                                {tMeta.label}
                              </Badge>
                              {isWinner && (
                                <Badge variant="outline" className="text-[9px] border-[var(--success)]/45 bg-[var(--success-soft)] text-[var(--success)]">
                                  #1 ACTIVE
                                </Badge>
                              )}
                              <Badge variant="outline" className="text-[9px] font-mono">P{b.priority}</Badge>
                            </div>
                            <p className="text-[10px] text-[var(--text-tertiary)] font-mono">
                              Location: {pMeta.label} · Pages: {b.visibility === "all" ? "Landing + App" : b.visibility === "landing" ? "Landing (/)" : "Inside App"} · {b.enabled ? b.status : "disabled"}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          className="text-red-400 shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteBanner(b.id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    );
                  });
                })()
              )}
            </div>

            {editingBanner && (
              <Card className="gradient-border">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm">Edit Banner / Promo</CardTitle>
                    <Badge variant="outline" className={cn("text-[10px]", (BANNER_TYPE_META[editingBanner.type] ?? BANNER_TYPE_META.general).badgeClass)}>
                      {(BANNER_TYPE_META[editingBanner.type] ?? BANNER_TYPE_META.general).label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Placement / Location */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Display Location</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(Object.keys(BANNER_PLACEMENT_META) as BannerPlacement[]).map((pl) => {
                        const pm = BANNER_PLACEMENT_META[pl];
                        const active = (editingBanner.placement || "top_bar") === pl;
                        return (
                          <button
                            key={pl}
                            type="button"
                            onClick={() =>
                              updateBanner(editingBanner.id, {
                                placement: pl,
                                visibility:
                                  pl === "landing_hero"
                                    ? "landing"
                                    : pl === "dashboard_top"
                                      ? "app"
                                      : editingBanner.visibility,
                              })
                            }
                            className={cn(
                              "rounded-xl border p-2.5 text-left transition-colors cursor-pointer",
                              active
                                ? "border-[#8B5CF6]/65 bg-[#8B5CF6]/12"
                                : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                            )}
                          >
                            <p className="text-xs font-medium">{pm.label}</p>
                            <p className="text-[10px] text-[var(--text-tertiary)]">{pm.locationDesc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Title</Label><Input value={editingBanner.title} onChange={(e) => updateBanner(editingBanner.id, { title: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Badge Pill (optional)</Label><Input value={editingBanner.badgeText ?? ""} onChange={(e) => updateBanner(editingBanner.id, { badgeText: e.target.value })} placeholder="NEW / PROMO" /></div>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Description</Label><Input value={editingBanner.description} onChange={(e) => updateBanner(editingBanner.id, { description: e.target.value })} /></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1"><Label className="text-xs">CTA Button Text</Label><Input value={editingBanner.ctaText} onChange={(e) => updateBanner(editingBanner.id, { ctaText: e.target.value })} placeholder="Explore" /></div>
                    <div className="space-y-1"><Label className="text-xs">CTA Link URL</Label><Input value={editingBanner.ctaUrl} onChange={(e) => updateBanner(editingBanner.id, { ctaUrl: e.target.value })} placeholder="/habits or https://..." /></div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Type</Label>
                      <Select value={editingBanner.type} onValueChange={(v) => updateBanner(editingBanner.id, { type: v as BannerType })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(Object.keys(BANNER_TYPE_META) as BannerType[]).map((t) => (
                            <SelectItem key={t} value={t}>{BANNER_TYPE_META[t].label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Page Scope</Label>
                      <Select value={editingBanner.visibility} onValueChange={(v) => updateBanner(editingBanner.id, { visibility: v as BannerVisibility })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Landing + App</SelectItem>
                          <SelectItem value="landing">Landing Page (/)</SelectItem>
                          <SelectItem value="app">Inside App Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Status</Label>
                      <Select value={editingBanner.status} onValueChange={(v) => updateBanner(editingBanner.id, { status: v as AnnouncementBannerConfig["status"] })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="draft">Draft</SelectItem>
                          <SelectItem value="published">Published</SelectItem>
                          <SelectItem value="scheduled">Scheduled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Priority</Label><Input type="number" value={editingBanner.priority} onChange={(e) => updateBanner(editingBanner.id, { priority: Number(e.target.value) })} /></div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Quick Gradient Swatches</Label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {GRADIENT_PRESETS.map((gp) => (
                        <button
                          key={gp.label}
                          type="button"
                          title={gp.label}
                          onClick={() => updateBanner(editingBanner.id, { gradient: gp.value })}
                          className="h-7 rounded-lg border border-white/15 cursor-pointer hover:scale-105 transition-transform"
                          style={{ background: gp.value }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Gradient Background CSS</Label><Input value={editingBanner.gradient} onChange={(e) => updateBanner(editingBanner.id, { gradient: e.target.value })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Text Color</Label><Input value={editingBanner.textColor} onChange={(e) => updateBanner(editingBanner.id, { textColor: e.target.value })} /></div>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Background Image URL (optional)</Label><Input value={editingBanner.backgroundImage} onChange={(e) => updateBanner(editingBanner.id, { backgroundImage: e.target.value })} placeholder="https://..." /></div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="space-y-1"><Label className="text-xs">Start Date</Label><Input type="date" value={editingBanner.schedule.startDate} onChange={(e) => updateBanner(editingBanner.id, { schedule: { ...editingBanner.schedule, startDate: e.target.value } })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Start Time</Label><Input type="time" value={editingBanner.schedule.startTime} onChange={(e) => updateBanner(editingBanner.id, { schedule: { ...editingBanner.schedule, startTime: e.target.value } })} /></div>
                    <div className="space-y-1"><Label className="text-xs">End Date</Label><Input type="date" value={editingBanner.schedule.endDate} onChange={(e) => updateBanner(editingBanner.id, { schedule: { ...editingBanner.schedule, endDate: e.target.value } })} /></div>
                    <div className="space-y-1"><Label className="text-xs">End Time</Label><Input type="time" value={editingBanner.schedule.endTime} onChange={(e) => updateBanner(editingBanner.id, { schedule: { ...editingBanner.schedule, endTime: e.target.value } })} /></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2.5 text-xs cursor-pointer">
                      <span>Enabled</span>
                      <Switch checked={editingBanner.enabled} onCheckedChange={(v) => updateBanner(editingBanner.id, { enabled: v })} />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2.5 text-xs cursor-pointer">
                      <span>Dismissible</span>
                      <Switch checked={editingBanner.dismissible} onCheckedChange={(v) => updateBanner(editingBanner.id, { dismissible: v })} />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2.5 text-xs cursor-pointer">
                      <span>Allow Multiple</span>
                      <Switch checked={editingBanner.allowMultiple} onCheckedChange={(v) => updateBanner(editingBanner.id, { allowMultiple: v })} />
                    </label>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* 4. SEASONAL & HOLIDAY EFFECTS */}
          <TabsContent value="seasonal" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  Holiday Campaign Presets
                </CardTitle>
                <CardDescription className="text-xs">
                  Add a campaign, then set exact dates &amp; timezone (supports Ethiopian &amp; lunar calendars).
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {HOLIDAY_PRESETS.map((hp) => (
                  <Button
                    key={hp.id}
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="text-xs"
                    onClick={() => addCampaignFromPreset(hp.id)}
                  >
                    <span>{hp.accentEmoji}</span>
                    {hp.label}
                  </Button>
                ))}
              </CardContent>
            </Card>

            {settings.seasonalCampaigns.length > 0 && (
              <div className="space-y-2">
                {settings.seasonalCampaigns.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCampaignId(c.id)}
                    className={cn(
                      "rounded-xl border p-3 cursor-pointer flex items-center justify-between gap-2",
                      selectedCampaignId === c.id
                        ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/10"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)]"
                    )}
                  >
                    <div>
                      <p className="text-xs font-semibold">
                        {c.accentEmoji} {c.name}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                        {c.manualOverride} · {c.schedule.startDate || "no start"} → {c.schedule.endDate || "no end"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="text-red-400"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCampaign(c.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {editingCampaign && (
              <Card className="gradient-border">
                <CardHeader className="pb-3"><CardTitle className="text-sm">Edit Campaign: {editingCampaign.name}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1"><Label className="text-xs">Name</Label><Input value={editingCampaign.name} onChange={(e) => updateCampaign(editingCampaign.id, { name: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label className="text-xs">Activation Mode</Label>
                      <Select value={editingCampaign.manualOverride} onValueChange={(v) => updateCampaign(editingCampaign.id, { manualOverride: v as SeasonalCampaign["manualOverride"] })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">Automatic by schedule</SelectItem>
                          <SelectItem value="force_on">Force ON (manual)</SelectItem>
                          <SelectItem value="force_off">Force OFF (manual)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="space-y-1"><Label className="text-xs">Start Date</Label><Input type="date" value={editingCampaign.schedule.startDate} onChange={(e) => updateCampaign(editingCampaign.id, { schedule: { ...editingCampaign.schedule, startDate: e.target.value } })} /></div>
                    <div className="space-y-1"><Label className="text-xs">Start Time</Label><Input type="time" value={editingCampaign.schedule.startTime} onChange={(e) => updateCampaign(editingCampaign.id, { schedule: { ...editingCampaign.schedule, startTime: e.target.value } })} /></div>
                    <div className="space-y-1"><Label className="text-xs">End Date</Label><Input type="date" value={editingCampaign.schedule.endDate} onChange={(e) => updateCampaign(editingCampaign.id, { schedule: { ...editingCampaign.schedule, endDate: e.target.value } })} /></div>
                    <div className="space-y-1"><Label className="text-xs">End Time</Label><Input type="time" value={editingCampaign.schedule.endTime} onChange={(e) => updateCampaign(editingCampaign.id, { schedule: { ...editingCampaign.schedule, endTime: e.target.value } })} /></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1"><Label className="text-xs">Accent Icon / Emoji</Label><Input value={editingCampaign.accentEmoji} onChange={(e) => updateCampaign(editingCampaign.id, { accentEmoji: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label className="text-xs">Background Pattern</Label>
                      <Select value={editingCampaign.seasonalPattern} onValueChange={(v) => updateCampaign(editingCampaign.id, { seasonalPattern: v as DecorationsConfig["seasonalPattern"] })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["none", "stars", "flakes", "sparkles", "geometric"].map((pt) => (
                            <SelectItem key={pt} value={pt} className="capitalize">{pt}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2 text-[11px] cursor-pointer">
                      <span>Enabled</span>
                      <Switch checked={editingCampaign.enabled} onCheckedChange={(v) => updateCampaign(editingCampaign.id, { enabled: v })} />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2 text-[11px] cursor-pointer">
                      <span>Snow</span>
                      <Switch checked={editingCampaign.enableSnow} onCheckedChange={(v) => updateCampaign(editingCampaign.id, { enableSnow: v })} />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2 text-[11px] cursor-pointer">
                      <span>Confetti</span>
                      <Switch checked={editingCampaign.enableConfetti} onCheckedChange={(v) => updateCampaign(editingCampaign.id, { enableConfetti: v })} />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2 text-[11px] cursor-pointer">
                      <span>Decorations</span>
                      <Switch checked={editingCampaign.enableDecorations} onCheckedChange={(v) => updateCampaign(editingCampaign.id, { enableDecorations: v })} />
                    </label>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Snow / Ice Controls */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Snowflake className="h-4 w-4 text-sky-300" />
                    Snow / Ice Effect
                  </CardTitle>
                  <Switch
                    checked={settings.effects.snow.enabled}
                    onCheckedChange={(v) =>
                      setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, enabled: v } } }))
                    }
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Style</Label>
                    <Select
                      value={settings.effects.snow.style}
                      onValueChange={(v) =>
                        setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, style: v as "snow" | "ice" } } }))
                      }
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="snow">Soft Snow</SelectItem>
                        <SelectItem value="ice">Ice Crystals</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Duration (sec, 0 = always)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={600}
                      value={settings.effects.snow.durationSeconds}
                      onChange={(e) =>
                        setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, durationSeconds: Number(e.target.value) } } }))
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-[11px]">Intensity ({settings.effects.snow.intensity})</Label><input type="range" min={5} max={100} value={settings.effects.snow.intensity} onChange={(e) => setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, intensity: Number(e.target.value) } } }))} className="w-full accent-[#8B5CF6]" /></div>
                  <div><Label className="text-[11px]">Size ({settings.effects.snow.particleSize}px)</Label><input type="range" min={1} max={8} value={settings.effects.snow.particleSize} onChange={(e) => setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, particleSize: Number(e.target.value) } } }))} className="w-full accent-[#8B5CF6]" /></div>
                  <div><Label className="text-[11px]">Speed ({settings.effects.snow.speed})</Label><input type="range" min={1} max={10} value={settings.effects.snow.speed} onChange={(e) => setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, speed: Number(e.target.value) } } }))} className="w-full accent-[#8B5CF6]" /></div>
                  <div><Label className="text-[11px]">Wind ({settings.effects.snow.wind})</Label><input type="range" min={-5} max={5} step={0.2} value={settings.effects.snow.wind} onChange={(e) => setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, wind: Number(e.target.value) } } }))} className="w-full accent-[#8B5CF6]" /></div>
                </div>
                <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2.5 cursor-pointer">
                  <span>Mobile performance mode (50% fewer particles)</span>
                  <Switch
                    checked={settings.effects.snow.mobilePerformanceMode}
                    onCheckedChange={(v) =>
                      setSettings((p) => ({ ...p, effects: { ...p.effects, snow: { ...p.effects.snow, mobilePerformanceMode: v } } }))
                    }
                  />
                </label>
              </CardContent>
            </Card>

            {/* Confetti & Decorations */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Confetti &amp; Decorations</CardTitle>
                  <Switch
                    checked={settings.effects.confetti.enabled}
                    onCheckedChange={(v) =>
                      setSettings((p) => ({ ...p, effects: { ...p.effects, confetti: { ...p.effects.confetti, enabled: v } } }))
                    }
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-[11px]">Particles ({settings.effects.confetti.particleCount})</Label><input type="range" min={20} max={200} value={settings.effects.confetti.particleCount} onChange={(e) => setSettings((p) => ({ ...p, effects: { ...p.effects, confetti: { ...p.effects.confetti, particleCount: Number(e.target.value) } } }))} className="w-full accent-[#8B5CF6]" /></div>
                  <div><Label className="text-[11px]">Duration ({settings.effects.confetti.durationMs}ms)</Label><input type="range" min={800} max={6000} step={200} value={settings.effects.confetti.durationMs} onChange={(e) => setSettings((p) => ({ ...p, effects: { ...p.effects, confetti: { ...p.effects.confetti, durationMs: Number(e.target.value) } } }))} className="w-full accent-[#8B5CF6]" /></div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2 cursor-pointer">
                    <span>Corner glow</span>
                    <Switch checked={settings.effects.decorations.decorativeCorners} onCheckedChange={(v) => setSettings((p) => ({ ...p, effects: { ...p.effects, decorations: { ...p.effects.decorations, decorativeCorners: v } } }))} />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2 cursor-pointer">
                    <span>Holiday icons</span>
                    <Switch checked={settings.effects.decorations.holidayIcons} onCheckedChange={(v) => setSettings((p) => ({ ...p, effects: { ...p.effects, decorations: { ...p.effects.decorations, holidayIcons: v } } }))} />
                  </label>
                  <Select value={settings.effects.decorations.seasonalPattern} onValueChange={(v) => setSettings((p) => ({ ...p, effects: { ...p.effects, decorations: { ...p.effects.decorations, seasonalPattern: v as DecorationsConfig["seasonalPattern"] } } }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["none", "stars", "flakes", "sparkles", "geometric"].map((pt) => (
                        <SelectItem key={pt} value={pt} className="capitalize">{pt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 5. MAINTENANCE MODE */}
          <TabsContent value="maintenance">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Maintenance Mode</CardTitle>
                <CardDescription className="text-xs">
                  Enforced server-side on user routes. Admins always keep access to <code className="font-mono">/admin</code> and auth routes stay open.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5 max-w-xs">
                  <Label>Mode</Label>
                  <Select
                    value={settings.maintenance.manualMode}
                    onValueChange={(v) =>
                      setSettings((p) => ({
                        ...p,
                        maintenance: {
                          ...p.maintenance,
                          manualMode: v as "auto" | "on" | "off",
                          enabled: v === "on",
                        },
                      }))
                    }
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="off">Off (Live)</SelectItem>
                      <SelectItem value="on">Active Immediately</SelectItem>
                      <SelectItem value="auto">Scheduled Window</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5"><Label>Title</Label><Input value={settings.maintenance.title} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, title: e.target.value } }))} /></div>
                <div className="space-y-1.5"><Label>Description</Label><Textarea rows={2} value={settings.maintenance.description} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, description: e.target.value } }))} /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label>Estimated Completion</Label><Input placeholder="e.g. Today at 4:00 PM EAT" value={settings.maintenance.estimatedCompletion} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, estimatedCompletion: e.target.value } }))} /></div>
                  <div className="space-y-1.5"><Label>Status Message</Label><Input placeholder="Upgrading database" value={settings.maintenance.statusMessage} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, statusMessage: e.target.value } }))} /></div>
                  <div className="space-y-1.5"><Label>Support Email</Label><Input value={settings.maintenance.supportEmail} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, supportEmail: e.target.value } }))} /></div>
                  <div className="space-y-1.5">
                    <Label>Illustration</Label>
                    <Select value={settings.maintenance.illustration} onValueChange={(v) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, illustration: v as "sparkles" | "wrench" | "clock" | "none" } }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sparkles">Sparkles</SelectItem>
                        <SelectItem value="wrench">Wrench</SelectItem>
                        <SelectItem value="clock">Clock</SelectItem>
                        <SelectItem value="none">None</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="space-y-1"><Label className="text-xs">Start Date</Label><Input type="date" value={settings.maintenance.schedule.startDate} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, schedule: { ...p.maintenance.schedule, startDate: e.target.value } } }))} /></div>
                  <div className="space-y-1"><Label className="text-xs">Start Time</Label><Input type="time" value={settings.maintenance.schedule.startTime} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, schedule: { ...p.maintenance.schedule, startTime: e.target.value } } }))} /></div>
                  <div className="space-y-1"><Label className="text-xs">End Date</Label><Input type="date" value={settings.maintenance.schedule.endDate} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, schedule: { ...p.maintenance.schedule, endDate: e.target.value } } }))} /></div>
                  <div className="space-y-1"><Label className="text-xs">End Time</Label><Input type="time" value={settings.maintenance.schedule.endTime} onChange={(e) => setSettings((p) => ({ ...p, maintenance: { ...p.maintenance, schedule: { ...p.maintenance.schedule, endTime: e.target.value } } }))} /></div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 6. SCHEDULING & AUTOMATION */}
          <TabsContent value="schedule">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-[#a78bfa]" />
                  Unified Schedule Overview
                </CardTitle>
                <CardDescription className="text-xs">
                  Evaluated server-side with DST-safe IANA timezone conversion — no browser needs to stay open.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {scheduleRows.length === 0 ? (
                  <p className="text-xs text-[var(--text-tertiary)] py-6 text-center">No scheduled items configured.</p>
                ) : (
                  scheduleRows.map((row) => (
                    <div key={`${row.kind}-${row.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[9px]">{row.kind}</Badge>
                          <span className="font-medium truncate">{row.name}</span>
                        </div>
                        <p className="text-[10px] font-mono text-[var(--text-tertiary)] mt-0.5">
                          {row.schedule.startDate || "Immediate"} {row.schedule.startTime || ""} &rarr; {row.schedule.endDate || "Indefinite"} {row.schedule.endTime || ""} ({row.schedule.timezone})
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] capitalize",
                          row.status === "active"
                            ? "border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)]"
                            : row.status === "scheduled"
                              ? "border-[#8B5CF6]/40 bg-[#8B5CF6]/12 text-[#c4b5fd]"
                              : "border-zinc-500/30 text-[var(--text-tertiary)]"
                        )}
                      >
                        {row.status === "active" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                        {row.status === "always" && <Eye className="h-3 w-3 mr-1" />}
                        {row.status}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Sticky Live Preview Panel */}
        <div className="xl:sticky xl:top-24">
          <LivePreviewPanel
            settings={settings}
            forceMaintenancePreview={activeTab === "maintenance"}
          />
        </div>
      </div>
    </div>
  );
}
