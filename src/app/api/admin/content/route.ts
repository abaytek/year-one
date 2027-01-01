import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";
import { generateId } from "@/lib/utils";

const schema = z.object({
  type: z.enum(["announcement", "faq", "motivational", "onboarding", "help", "banner", "category"]),
  title: z.string().trim().min(1).max(200),
  body: z.string().max(4000).default(""),
  status: z.enum(["draft", "published"]).default("draft"),
  sortOrder: z.number().int().default(0),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export async function GET(req: Request) {
  const gate = await requireAdminApi("content.manage");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";

  let query = admin
    .from("site_content")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });
  if (type !== "all") query = query.eq("type", type);

  const { data, error } = await query;
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, items: data ?? [] });
}

export async function POST(req: Request) {
  const gate = await requireAdminApi("content.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;

  const raw = await req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid content payload." }, { status: 400 });
  }
  const d = parsed.data;
  const id = generateId("cnt");
  const { data, error } = await admin
    .from("site_content")
    .insert({
      id,
      type: d.type,
      title: d.title,
      body: d.body,
      status: d.status,
      sort_order: d.sortOrder,
      metadata: d.metadata,
      created_by: actor.uid,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: d.status === "published" ? "content_published" : "content_created",
    targetEntity: "site_content",
    targetId: id,
    metadata: { type: d.type, title: d.title },
  });
  return NextResponse.json({ ok: true, item: data }, { status: 201 });
}
