import { NextResponse } from "next/server";
import { getAfroMessageConfig, getSmtpConfig } from "@/lib/server/env";
import { isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { timingSafeEqualStr } from "@/lib/server/auth-action";

/**
 * Server-side cron endpoint for scheduled habit & challenge reminders.
 * Fail-closed: ALWAYS requires `CRON_SECRET` via constant-time Bearer token check.
 */
export async function GET(req: Request) {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) {
    return NextResponse.json(
      { ok: false, error: "Cron endpoint disabled: CRON_SECRET is not configured." },
      { status: 503 }
    );
  }

  const authHeader = req.headers.get("authorization") || "";
  const expected = `Bearer ${cronSecret}`;
  if (!timingSafeEqualStr(authHeader, expected)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    smtpReady: Boolean(getSmtpConfig()),
    smsReady: Boolean(getAfroMessageConfig()),
    adminSdkConfigured: isSupabaseAdminConfigured(),
  });
}
