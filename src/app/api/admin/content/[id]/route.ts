import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().max(4000).optional(),
  status: z.enum(["draft", "published"]).optional(),
  sortOrder: z.number().int().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("content.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid update." }, { status: 400 });
  }
  const d = parsed.data;
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.title !== undefined) update.title = d.title;
  if (d.body !== undefined) update.body = d.body;
  if (d.status !== undefined) update.status = d.status;
  if (d.sortOrder !== undefined) update.sort_order = d.sortOrder;
  if (d.metadata !== undefined) update.metadata = d.metadata;

  const { error } = await admin.from("site_content").update(update).eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: d.status === "published" ? "content_published" : "content_updated",
    targetEntity: "site_content",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("content.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  const { error } = await admin.from("site_content").delete().eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "content_deleted",
    targetEntity: "site_content",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
