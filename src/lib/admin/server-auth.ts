import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasPermission,
  isAdminRole,
  type AccountStatus,
  type AdminPermission,
  type AppRole,
} from "./rbac";

export interface AdminActor {
  uid: string;
  email: string;
  displayName: string;
  role: AppRole;
  accountStatus: AccountStatus;
}

/**
 * Resolves the authenticated admin actor strictly from the verified Supabase
 * session cookie + authoritative `profiles` row fetched via service_role.
 * NEVER trusts role, email, or user ID sent in client headers/body.
 */
export async function getAdminActor(): Promise<AdminActor | null> {
  const supabase = await createSupabaseServer();
  const admin = getSupabaseAdmin();
  if (!supabase || !admin) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profile } = await admin
    .from("profiles")
    .select("email, display_name, role, account_status")
    .eq("uid", user.id)
    .maybeSingle();

  if (!profile) return null;
  const role = (profile.role as AppRole) || "USER";
  const accountStatus = (profile.account_status as AccountStatus) || "active";

  if (!isAdminRole(role) || accountStatus !== "active") {
    return null;
  }

  return {
    uid: user.id,
    email: (profile.email as string) || user.email || "",
    displayName: (profile.display_name as string) || user.email || "Admin",
    role,
    accountStatus,
  };
}

/**
 * Server-side permission gate for Admin API routes.
 */
export async function requireAdminApi(permission: AdminPermission): Promise<
  | { ok: true; actor: AdminActor; admin: NonNullable<ReturnType<typeof getSupabaseAdmin>> }
  | { ok: false; response: NextResponse }
> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." },
        { status: 503 }
      ),
    };
  }

  const supabase = await createSupabaseServer();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication service unavailable." },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("email, display_name, role, account_status")
    .eq("uid", user.id)
    .maybeSingle();

  const role = (profile?.role as AppRole) || "USER";
  const accountStatus = (profile?.account_status as AccountStatus) || "active";

  if (accountStatus !== "active") {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Account is suspended." },
        { status: 403 }
      ),
    };
  }

  if (!hasPermission(role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: `Forbidden: missing permission "${permission}".` },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    actor: {
      uid: user.id,
      email: (profile?.email as string) || user.email || "",
      displayName: (profile?.display_name as string) || user.email || "Admin",
      role,
      accountStatus,
    },
    admin,
  };
}
