import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { sanitizeSearchTerm } from "@/lib/server/auth-action";

export async function GET(req: Request) {
  const gate = await requireAdminApi("audit.view");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "all";
  const q = sanitizeSearchTerm(searchParams.get("q") || "");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") || 25)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = admin
    .from("admin_audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (action !== "all") query = query.eq("action", action);
  if (q) query = query.or(`actor_email.ilike.%${q}%,target_id.ilike.%${q}%,action.ilike.%${q}%`);

  const { data, count, error } = await query.range(from, to);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    total: count ?? 0,
    page,
    pageSize,
    logs: data ?? [],
  });
}
