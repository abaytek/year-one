import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { hasPermission } from "@/lib/admin/rbac";
import { logAdminAction } from "@/lib/admin/audit";
import { normalizeExperienceSettings } from "@/lib/experience/resolver";
import { invalidateExperienceCache } from "@/lib/experience/server";
import type { UnifiedExperienceSettings } from "@/lib/experience/types";

function mapToDbColumns(s: Partial<UnifiedExperienceSettings>) {
  const out: Record<string, unknown> = {};
  if (s.appName !== undefined) out.app_name = s.appName;
  if (s.tagline !== undefined) out.tagline = s.tagline;
  if (s.logoUrl !== undefined) out.logo_url = s.logoUrl || null;
  if (s.registrationEnabled !== undefined) out.registration_enabled = s.registrationEnabled;
  if (s.defaultTimezone !== undefined) out.default_timezone = s.defaultTimezone;
  if (s.featuredChallengeIds !== undefined) out.featured_challenge_ids = s.featuredChallengeIds;
  if (s.notificationDefaults !== undefined) out.notification_defaults = s.notificationDefaults;
  if (s.appearance !== undefined) out.appearance = s.appearance;
  if (s.banners !== undefined) {
    out.banners = s.banners;
    // Keep legacy homepage_banner synced with highest-priority active banner
    const top = [...s.banners]
      .filter((b) => b.enabled && b.status === "published")
      .sort((a, b) => (b.priority || 0) - (a.priority || 0))[0];
    out.homepage_banner = top
      ? { enabled: true, text: top.title, href: top.ctaUrl || "" }
      : { enabled: false, text: "", href: "" };
  }
  if (s.seasonalCampaigns !== undefined) out.seasonal_campaigns = s.seasonalCampaigns;
  if (s.effects !== undefined) out.effects = s.effects;
  if (s.maintenance !== undefined) {
    out.maintenance_config = s.maintenance;
    out.maintenance_mode = s.maintenance.manualMode === "on" || (s.maintenance.manualMode !== "off" && s.maintenance.enabled);
    out.maintenance_message = s.maintenance.description || "";
  }
  return out;
}

export async function GET() {
  const gate = await requireAdminApi("experience.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;

  const { data, error } = await admin
    .from("app_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  let row = data as Record<string, unknown> | null;
  let migrationReady = !error;

  if (error) {
    migrationReady = false;
    const { data: base } = await admin
      .from("app_settings")
      .select(
        "app_name, tagline, logo_url, registration_enabled, maintenance_mode, maintenance_message, default_timezone, featured_challenge_ids, homepage_banner, notification_defaults, updated_at"
      )
      .eq("id", "default")
      .maybeSingle();
    row = base as Record<string, unknown> | null;
  }

  const published = normalizeExperienceSettings(row);
  const draft = (row?.draft_config as UnifiedExperienceSettings | null) ?? null;

  return NextResponse.json({
    ok: true,
    migrationReady,
    canManageCoreSettings: hasPermission(actor.role, "settings.manage"),
    settings: published,
    draft,
    role: actor.role,
  });
}

export async function PATCH(req: Request) {
  const gate = await requireAdminApi("experience.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;

  const raw = (await req.json().catch(() => null)) as {
    mode?: "draft" | "publish" | "discard_draft";
    settings?: Partial<UnifiedExperienceSettings>;
  } | null;

  if (!raw || !raw.mode) {
    return NextResponse.json({ ok: false, error: "Missing save mode." }, { status: 400 });
  }

  const isSuperAdmin = hasPermission(actor.role, "settings.manage");
  const now = new Date().toISOString();

  if (raw.mode === "discard_draft") {
    const { error } = await admin
      .from("app_settings")
      .update({ draft_config: null, updated_by: actor.uid, updated_at: now })
      .eq("id", "default");
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await logAdminAction({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "experience_draft_discarded",
      targetEntity: "app_settings",
      targetId: "default",
    });
    return NextResponse.json({ ok: true });
  }

  const incoming = raw.settings ?? {};
  // ADMIN without settings.manage can ONLY update banners, seasonalCampaigns, and effects
  const scopedSettings: Partial<UnifiedExperienceSettings> = isSuperAdmin
    ? incoming
    : {
        banners: incoming.banners,
        seasonalCampaigns: incoming.seasonalCampaigns,
        effects: incoming.effects,
      };

  if (raw.mode === "draft") {
    const { error } = await admin
      .from("app_settings")
      .upsert(
        {
          id: "default",
          draft_config: { ...scopedSettings, updatedAt: now },
          updated_by: actor.uid,
          updated_at: now,
        },
        { onConflict: "id" }
      );
    if (error) {
      return NextResponse.json(
        { ok: false, error: "Run migration 0004_seasonal_experience.sql to enable draft/publish snapshots." },
        { status: 500 }
      );
    }
    await logAdminAction({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "experience_draft_saved",
      targetEntity: "app_settings",
      targetId: "default",
      metadata: { keys: Object.keys(scopedSettings) },
    });
    return NextResponse.json({ ok: true, mode: "draft" });
  }

  // Publish live
  const dbUpdate = mapToDbColumns(scopedSettings);
  const { data: cur } = await admin
    .from("app_settings")
    .select("version")
    .eq("id", "default")
    .maybeSingle();

  const nextVersion = Number((cur as { version?: number } | null)?.version ?? 1) + 1;
  const { error } = await admin
    .from("app_settings")
    .upsert(
      {
        id: "default",
        ...dbUpdate,
        draft_config: null,
        published_at: now,
        version: nextVersion,
        updated_by: actor.uid,
        updated_at: now,
      },
      { onConflict: "id" }
    );

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  invalidateExperienceCache();

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "experience_published",
    targetEntity: "app_settings",
    targetId: "default",
    metadata: { version: nextVersion, keys: Object.keys(scopedSettings) },
  });

  return NextResponse.json({ ok: true, mode: "publish", version: nextVersion, publishedAt: now });
}
