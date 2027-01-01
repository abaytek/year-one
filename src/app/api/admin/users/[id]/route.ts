import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { hasPermission } from "@/lib/admin/rbac";
import { logAdminAction } from "@/lib/admin/audit";
import { ACHIEVEMENT_DEFINITION_MAP } from "@/lib/achievements/definitions";

const patchSchema = z.object({
  action: z.enum(["suspend", "restore", "activate", "change_role"]),
  reason: z.string().max(300).optional(),
  role: z.enum(["USER", "SUPPORT", "ADMIN", "SUPER_ADMIN"]).optional(),
});

/**
 * Privacy-respecting user detail lookup.
 * NEVER reads or exposes: private journal entries, notes, or personal reflections!
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("users.view");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  const { id } = await context.params;

  const { data: profile } = await admin
    .from("profiles")
    .select(
      "uid, email, display_name, photo_url, role, account_status, suspended_reason, suspended_at, email_verified, onboarding_completed, created_at, updated_at, last_login_at"
    )
    .eq("uid", id)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
  }

  const [
    pubProfileRes,
    habitsCountRes,
    habitDoneCountRes,
    tasksCountRes,
    tasksDoneCountRes,
    challengesRes,
    achievementsRes,
  ] = await Promise.all([
    admin
      .from("public_profiles")
      .select("username, bio, enabled")
      .eq("user_id", id)
      .maybeSingle(),
    admin.from("habits").select("*", { count: "exact", head: true }).eq("user_id", id),
    admin
      .from("habit_logs")
      .select("*", { count: "exact", head: true })
      .eq("user_id", id)
      .eq("completed", true),
    admin.from("activities").select("*", { count: "exact", head: true }).eq("user_id", id),
    admin
      .from("activities")
      .select("*", { count: "exact", head: true })
      .eq("user_id", id)
      .eq("status", "completed"),
    admin
      .from("challenges")
      .select("id, name, status, duration_days, start_date, estimated_end_date, attempt_number")
      .eq("user_id", id)
      .order("updated_at", { ascending: false })
      .limit(25),
    admin
      .from("user_achievements")
      .select("id, achievement_id, public_id, status, is_public, unlocked_at")
      .eq("user_id", id)
      .order("unlocked_at", { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    ok: true,
    user: {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.display_name,
      photoUrl: profile.photo_url,
      username: (pubProfileRes.data?.username as string | null) ?? null,
      publicProfileEnabled: Boolean(pubProfileRes.data?.enabled),
      role: profile.role || "USER",
      accountStatus: profile.account_status || "active",
      suspendedReason: profile.suspended_reason ?? null,
      suspendedAt: profile.suspended_at ?? null,
      emailVerified: Boolean(profile.email_verified),
      onboardingCompleted: Boolean(profile.onboarding_completed),
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
      lastLoginAt: profile.last_login_at,
    },
    activity: {
      habitsTotal: habitsCountRes.count ?? 0,
      habitCheckinsCompleted: habitDoneCountRes.count ?? 0,
      tasksTotal: tasksCountRes.count ?? 0,
      tasksCompleted: tasksDoneCountRes.count ?? 0,
    },
    challenges: (challengesRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      durationDays: c.duration_days,
      startDate: String(c.start_date).slice(0, 10),
      estimatedEndDate: String(c.estimated_end_date).slice(0, 10),
      attemptNumber: c.attempt_number,
    })),
    achievements: (achievementsRes.data ?? []).map((a) => {
      const def = ACHIEVEMENT_DEFINITION_MAP.get(a.achievement_id as string);
      return {
        id: a.id,
        achievementId: a.achievement_id,
        name: def?.name || a.achievement_id,
        category: def?.category || "consistency",
        rarity: def?.rarity || "common",
        status: a.status,
        isPublic: Boolean(a.is_public),
        unlockedAt: a.unlocked_at,
      };
    }),
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("users.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  const raw = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const { action, reason, role } = parsed.data;

  if (action === "change_role") {
    if (!hasPermission(actor.role, "roles.manage")) {
      return NextResponse.json(
        { ok: false, error: "Only SUPER_ADMIN can manage roles." },
        { status: 403 }
      );
    }
    if (!role) {
      return NextResponse.json({ ok: false, error: "Missing target role." }, { status: 400 });
    }
    if (id === actor.uid && role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { ok: false, error: "You cannot demote your own Super Admin account." },
        { status: 400 }
      );
    }

    const { error } = await admin
      .from("profiles")
      .update({ role, updated_at: new Date().toISOString() })
      .eq("uid", id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    await logAdminAction({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "user_role_changed",
      targetEntity: "profile",
      targetId: id,
      metadata: { newRole: role },
    });
    return NextResponse.json({ ok: true, role });
  }

  if (action === "suspend") {
    if (id === actor.uid) {
      return NextResponse.json(
        { ok: false, error: "You cannot suspend your own account." },
        { status: 400 }
      );
    }
    const { error } = await admin
      .from("profiles")
      .update({
        account_status: "suspended",
        suspended_reason: reason?.trim() || "Suspended by administrator",
        suspended_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("uid", id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    await logAdminAction({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "user_suspended",
      targetEntity: "profile",
      targetId: id,
      metadata: { reason: reason?.trim() || "" },
    });
    return NextResponse.json({ ok: true, accountStatus: "suspended" });
  }

  // restore / activate
  const { error } = await admin
    .from("profiles")
    .update({
      account_status: "active",
      suspended_reason: null,
      suspended_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("uid", id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "user_restored",
    targetEntity: "profile",
    targetId: id,
  });
  return NextResponse.json({ ok: true, accountStatus: "active" });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApi("users.delete");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;
  const { id } = await context.params;

  if (id === actor.uid) {
    return NextResponse.json(
      { ok: false, error: "You cannot delete your own Super Admin account here." },
      { status: 400 }
    );
  }

  // Delete auth user (cascades all user-owned FK rows across schema)
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "user_deleted",
    targetEntity: "auth.user",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
