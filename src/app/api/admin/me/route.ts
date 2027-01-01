import { NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin/server-auth";

/**
 * Lightweight UI-visibility endpoint.
 * Never grants access — all real admin routes enforce RBAC independently.
 */
export async function GET() {
  const actor = await getAdminActor();
  if (!actor) {
    return NextResponse.json({ ok: true, isAdmin: false, role: "USER" });
  }
  return NextResponse.json({
    ok: true,
    isAdmin: true,
    role: actor.role,
  });
}
