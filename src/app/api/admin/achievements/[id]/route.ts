import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(4).max(400).optional(),
  rarity: z.enum(["common", "rare", "epic", "legendary"]).optional(),
  theme: z.enum(["indigo", "violet", "emerald", "gold"]).optional(),
  icon: z.string().max(40).optional(),
  iconUrl: z.string().max(400).nullable().optional(),
  enabled: z.boolean().optional(),
  featured: z.boolean().optional(),
  conditionSummary: z.string().max(160).optional(),
  targetValue: z.number().min(1).optional(),
});

/**
 * Edits an achievement definition WITHOUT revoking or altering existing user unlocks.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("achievements.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
  }
  const d = parsed.data;
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.name !== undefined) update.name = d.name;
  if (d.description !== undefined) update.description = d.description;
  if (d.rarity !== undefined) update.rarity = d.rarity;
  if (d.theme !== undefined) update.theme = d.theme;
  if (d.icon !== undefined) update.icon = d.icon;
  if (d.iconUrl !== undefined) update.icon_url = d.iconUrl;
  if (d.enabled !== undefined) update.enabled = d.enabled;
  if (d.featured !== undefined) update.featured = d.featured;
  if (d.conditionSummary !== undefined) update.condition_summary = d.conditionSummary;
  if (d.targetValue !== undefined) update.target_value = d.targetValue;

  const { error } = await admin.from("achievement_definitions").update(update).eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "achievement_updated",
    targetEntity: "achievement_definition",
    targetId: id,
    metadata: { enabled: d.enabled, featured: d.featured },
  });
  return NextResponse.json({ ok: true });
}
