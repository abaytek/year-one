import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";
import { generateId } from "@/lib/utils";

const reqSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  description: z.string().max(400).optional(),
  type: z.enum(["checkbox", "numeric", "duration", "quantity", "text", "photo", "note"]),
  target: z.number().optional(),
  unit: z.string().max(40).optional(),
  required: z.boolean().default(true),
});

const challengeSchema = z.object({
  name: z.string().trim().min(2).max(140),
  description: z.string().max(800).default(""),
  icon: z.string().max(40).default("trophy"),
  color: z.string().max(24).default("#8B5CF6"),
  durationDays: z.number().int().min(1).max(366),
  category: z.enum(["fitness", "productivity", "discipline", "learning", "mindfulness", "custom"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced", "extreme"]),
  status: z.enum(["draft", "published"]).default("draft"),
  featured: z.boolean().default(false),
  popular: z.boolean().default(false),
  recommended: z.boolean().default(false),
  isOfficialRules: z.boolean().default(false),
  coverImageUrl: z.string().max(400).optional().nullable(),
  objectives: z.array(z.string().max(240)).default([]),
  rules: z.array(z.string().max(240)).default([]),
  preparation: z.array(z.string().max(240)).default([]),
  safetyNote: z.string().max(400).optional(),
  completionCriteria: z.string().max(400).default(""),
  missedDayPolicy: z.enum(["restart_day_1", "continue", "pause", "limited_misses", "custom"]).default("continue"),
  maxMissedDays: z.number().int().min(0).max(100).optional(),
  allowRestDays: z.boolean().default(false),
  restDaysPerWeek: z.number().int().min(0).max(7).optional(),
  requirements: z.array(reqSchema).default([]),
});

export async function GET() {
  const gate = await requireAdminApi("challenges.manage");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { data, error } = await admin
    .from("challenge_templates")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    templates: (data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      icon: r.icon,
      color: r.color,
      durationDays: r.duration_days,
      category: r.category,
      difficulty: r.difficulty,
      status: r.status || "published",
      visibility: r.visibility || "public",
      featured: Boolean(r.featured),
      popular: Boolean(r.popular),
      recommended: Boolean(r.recommended),
      isOfficialRules: Boolean(r.is_official_rules),
      coverImageUrl: r.cover_image_url ?? null,
      missedDayPolicy: r.missed_day_policy,
      requirementsCount: Array.isArray(r.requirements) ? r.requirements.length : 0,
      updatedAt: r.updated_at,
    })),
  });
}

export async function POST(req: Request) {
  const gate = await requireAdminApi("challenges.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;

  const raw = await req.json().catch(() => null);
  const parsed = challengeSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid challenge configuration." },
      { status: 400 }
    );
  }
  const d = parsed.data;
  if (d.status === "published" && d.requirements.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Add at least one daily requirement before publishing." },
      { status: 400 }
    );
  }

  const id = generateId("syschg");
  const now = new Date().toISOString();
  const { error } = await admin.from("challenge_templates").insert({
    id,
    user_id: actor.uid,
    name: d.name,
    description: d.description,
    icon: d.icon,
    color: d.color,
    duration_days: d.durationDays,
    category: d.category,
    difficulty: d.difficulty,
    status: d.status,
    is_system: true,
    is_built_in: true,
    is_official_rules: d.isOfficialRules,
    featured: d.featured,
    popular: d.popular,
    recommended: d.recommended,
    cover_image_url: d.coverImageUrl || null,
    objectives: d.objectives,
    rules: d.rules,
    preparation: d.preparation,
    safety_note: d.safetyNote || null,
    completion_criteria: d.completionCriteria,
    missed_day_policy: d.missedDayPolicy,
    max_missed_days: d.maxMissedDays ?? null,
    allow_rest_days: d.allowRestDays,
    rest_days_per_week: d.restDaysPerWeek ?? null,
    requirements: d.requirements,
    milestones: [
      { day: Math.max(1, Math.round(d.durationDays * 0.25)), title: "Quarter Complete" },
      { day: Math.max(1, Math.round(d.durationDays * 0.5)), title: "Halfway Mark" },
      { day: d.durationDays, title: "Challenge Finished" },
    ],
    visibility: d.status === "published" ? "public" : "private",
    created_at: now,
    updated_at: now,
  });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: d.status === "published" ? "challenge_published" : "challenge_created",
    targetEntity: "challenge_template",
    targetId: id,
    metadata: { name: d.name, durationDays: d.durationDays, status: d.status },
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
