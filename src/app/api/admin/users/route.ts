import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { sanitizeSearchTerm } from "@/lib/server/auth-action";

export async function GET(req: Request) {
  const gate = await requireAdminApi("users.view");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { searchParams } = new URL(req.url);
  const q = sanitizeSearchTerm(searchParams.get("q") || "");
  const roleFilter = searchParams.get("role") || "all";
  const statusFilter = searchParams.get("status") || "all";
  const sort = searchParams.get("sort") || "newest";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(5, Number(searchParams.get("pageSize") || 20)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = admin
    .from("profiles")
    .select(
      "uid, email, display_name, photo_url, role, account_status, email_verified, onboarding_completed, created_at, last_login_at",
      { count: "exact" }
    );

  if (roleFilter !== "all") {
    query = query.eq("role", roleFilter);
  }
  if (statusFilter !== "all") {
    query = query.eq("account_status", statusFilter);
  }
  if (q) {
    query = query.or(`email.ilike.%${q}%,display_name.ilike.%${q}%`);
  }

  if (sort === "oldest") {
    query = query.order("created_at", { ascending: true });
  } else if (sort === "last_active") {
    query = query.order("last_login_at", { ascending: false });
  } else if (sort === "name") {
    query = query.order("display_name", { ascending: true });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const { data: rows, count, error } = await query.range(from, to);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const uids = (rows ?? []).map((r) => r.uid as string);
  const { data: pubProfiles } =
    uids.length > 0
      ? await admin
          .from("public_profiles")
          .select("user_id, username, enabled")
          .in("user_id", uids)
      : { data: [] };

  const pubMap = new Map(
    (pubProfiles ?? []).map((p) => [p.user_id as string, p])
  );

  return NextResponse.json({
    ok: true,
    total: count ?? 0,
    page,
    pageSize,
    users: (rows ?? []).map((r) => {
      const pub = pubMap.get(r.uid as string);
      return {
        uid: r.uid,
        email: r.email,
        displayName: r.display_name,
        photoUrl: r.photo_url,
        username: (pub?.username as string | null) ?? null,
        publicProfileEnabled: Boolean(pub?.enabled),
        role: r.role || "USER",
        accountStatus: r.account_status || "active",
        emailVerified: Boolean(r.email_verified),
        onboardingCompleted: Boolean(r.onboarding_completed),
        createdAt: r.created_at,
        lastLoginAt: r.last_login_at,
      };
    }),
  });
}
