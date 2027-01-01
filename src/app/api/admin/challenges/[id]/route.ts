import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";
import { generateId } from "@/lib/utils";

const patchSchema = z.object({
  action: z.enum(["update", "publish", "unpublish", "duplicate"]).default("update"),
  name: z.string().trim().min(2).max(140).optional(),
  description: z.string().max(800).optional(),
  icon: z.string().max(40).optional(),
  color: z.string().max(24).optional(),
  durationDays: z.number().int().min(1).max(366).optional(),
  category: z.enum(["fitness", "productivity", "discipline", "learning", "mindfulness", "custom"]).optional(),
  difficulty: z.enum(["beginner", "intermediate", "advanced", "extreme"]).optional(),
  featured: z.boolean().optional(),
  popular: z.boolean().optional(),
  recommended: z.boolean().optional(),
  coverImageUrl: z.string().max(400).nullable().optional(),
  missedDayPolicy: z.enum(["restart_day_1", "continue", "pause", "limited_misses", "custom"]).optional(),
  rules: z.array(z.string().max(240)).optional(),
  objectives: z.array(z.string().max(240)).optional(),
  requirements: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("challenges.manage");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  const { id } = await context.params;

  const { data, error } = await admin
    .from("challenge_templates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ ok: false, error: "Challenge template not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, template: data });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("challenges.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid update payload." }, { status: 400 });
  }
  const d = parsed.data;

  if (d.action === "duplicate") {
    const { data: src } = await admin
      .from("challenge_templates")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!src) {
      return NextResponse.json({ ok: false, error: "Source template not found." }, { status: 404 });
    }
    const newId = generateId("syschg");
    const { error } = await admin.from("challenge_templates").insert({
      ...src,
      id: newId,
      name: `${src.name} (Copy)`,
      status: "draft",
      visibility: "private",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await logAdminAction({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "challenge_duplicated",
      targetEntity: "challenge_template",
      targetId: newId,
      metadata: { sourceId: id },
    });
    return NextResponse.json({ ok: true, id: newId });
  }

  // Note: editing a template NEVER modifies existing user `challenges` instances.
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.action === "publish") {
    update.status = "published";
    update.visibility = "public";
  } else if (d.action === "unpublish") {
    update.status = "draft";
    update.visibility = "private";
  }
  if (d.name !== undefined) update.name = d.name;
  if (d.description !== undefined) update.description = d.description;
  if (d.icon !== undefined) update.icon = d.icon;
  if (d.color !== undefined) update.color = d.color;
  if (d.durationDays !== undefined) update.duration_days = d.durationDays;
  if (d.category !== undefined) update.category = d.category;
  if (d.difficulty !== undefined) update.difficulty = d.difficulty;
  if (d.featured !== undefined) update.featured = d.featured;
  if (d.popular !== undefined) update.popular = d.popular;
  if (d.recommended !== undefined) update.recommended = d.recommended;
  if (d.coverImageUrl !== undefined) update.cover_image_url = d.coverImageUrl;
  if (d.missedDayPolicy !== undefined) update.missed_day_policy = d.missedDayPolicy;
  if (d.rules !== undefined) update.rules = d.rules;
  if (d.objectives !== undefined) update.objectives = d.objectives;
  if (d.requirements !== undefined) update.requirements = d.requirements;

  const { error } = await admin.from("challenge_templates").update(update).eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: d.action === "publish" ? "challenge_published" : d.action === "unpublish" ? "challenge_unpublished" : "challenge_updated",
    targetEntity: "challenge_template",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("challenges.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  const { error } = await admin.from("challenge_templates").delete().eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "challenge_deleted",
    targetEntity: "challenge_template",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
