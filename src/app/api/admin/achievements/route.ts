import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";

const createSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9_]{3,60}$/, "ID must be 3–60 lowercase letters, numbers, or underscores."),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(4).max(400),
  category: z.enum(["challenges", "habits", "consistency", "productivity", "learning"]),
  icon: z.string().max(40).default("trophy"),
  rarity: z.enum(["common", "rare", "epic", "legendary"]),
  theme: z.enum(["indigo", "violet", "emerald", "gold"]).default("indigo"),
  conditionSummary: z.string().max(160).default(""),
  targetValue: z.number().min(1),
  metricKey: z.string().max(80).default("totalActiveDays"),
  defaultShareable: z.boolean().default(false),
  enabled: z.boolean().default(true),
  featured: z.boolean().default(false),
});

export async function GET() {
  const gate = await requireAdminApi("achievements.manage");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const [defsRes, unlocksRes] = await Promise.all([
    admin.from("achievement_definitions").select("*").order("sort_order", { ascending: true }),
    admin.from("user_achievements").select("achievement_id"),
  ]);

  if (defsRes.error) {
    return NextResponse.json({ ok: false, error: defsRes.error.message }, { status: 500 });
  }

  const counts = new Map<string, number>();
  for (const r of unlocksRes.data ?? []) {
    const k = r.achievement_id as string;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  return NextResponse.json({
    ok: true,
    achievements: (defsRes.data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      category: d.category,
      icon: d.icon,
      iconUrl: d.icon_url ?? null,
      rarity: d.rarity,
      theme: d.theme,
      conditionSummary: d.condition_summary,
      targetValue: Number(d.target_value),
      metricKey: d.metric_key,
      defaultShareable: Boolean(d.default_shareable),
      enabled: d.enabled !== false,
      featured: Boolean(d.featured),
      unlockCount: counts.get(d.id as string) ?? 0,
    })),
  });
}

export async function POST(req: Request) {
  const gate = await requireAdminApi("achievements.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;

  const raw = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid achievement definition." },
      { status: 400 }
    );
  }
  const d = parsed.data;

  const { error } = await admin.from("achievement_definitions").insert({
    id: d.id,
    name: d.name,
    description: d.description,
    category: d.category,
    icon: d.icon,
    rarity: d.rarity,
    theme: d.theme,
    condition_summary: d.conditionSummary,
    target_value: d.targetValue,
    metric_key: d.metricKey,
    default_shareable: d.defaultShareable,
    enabled: d.enabled,
    featured: d.featured,
    sort_order: 500,
  });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "achievement_created",
    targetEntity: "achievement_definition",
    targetId: d.id,
    metadata: { name: d.name, rarity: d.rarity },
  });
  return NextResponse.json({ ok: true, id: d.id }, { status: 201 });
}
