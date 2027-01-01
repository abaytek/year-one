import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { normalizeUsername, USERNAME_REGEX } from "@/lib/achievements/definitions";

const RESERVED = new Set([
  "admin", "api", "app", "auth", "dashboard", "goals", "habits", "journal",
  "login", "logout", "onboarding", "reset-password", "settings", "signup",
  "tracker", "verify", "verify-email", "achievements", "calendar", "analytics",
  "activity", "profile", "profiles", "u", "user", "users", "yearone", "year-one",
]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("username") || "";
  const uid = searchParams.get("uid") || "";
  const normalized = normalizeUsername(raw);

  if (!USERNAME_REGEX.test(normalized)) {
    return NextResponse.json({
      available: false,
      normalized,
      error: "Username must be 3–30 chars (lowercase letters, numbers, '-', '_').",
    });
  }

  if (RESERVED.has(normalized)) {
    return NextResponse.json({
      available: false,
      normalized,
      error: "That username is reserved.",
    });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ available: true, normalized });
  }

  const { data } = await admin
    .from("public_profiles")
    .select("user_id")
    .eq("username", normalized)
    .maybeSingle();

  const available = !data || (Boolean(uid) && data.user_id === uid);
  return NextResponse.json({ available, normalized });
}
