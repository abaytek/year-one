import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSmtpConfig } from "@/lib/server/env";
import { sendTemplateEmail } from "@/lib/server/email.service";
import {
  checkRateLimitShared,
  getClientIp,
  resolveAppOrigin,
  verifySameOrigin,
} from "@/lib/server/auth-action";

const schema = z.object({
  email: z.string().trim().email().max(160),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
    }
    const email = parsed.data.email.toLowerCase();
    const ip = getClientIp(req);

    const [ipLimit, emailLimit] = await Promise.all([
      checkRateLimitShared(`pw_ip:${ip}`, 5, 15 * 60 * 1000),
      checkRateLimitShared(`pw_em:${email}`, 3, 15 * 60 * 1000),
    ]);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retry = Math.max(ipLimit.retryAfterSec, emailLimit.retryAfterSec);
      return NextResponse.json(
        { ok: false, error: "Too many reset requests. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(retry) } }
      );
    }

    if (!getSmtpConfig()) {
      return NextResponse.json(
        { ok: false, error: "Google SMTP is not configured on the server." },
        { status: 503 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Custom SMTP password-reset links require SUPABASE_SERVICE_ROLE_KEY in your server environment.",
        },
        { status: 503 }
      );
    }

    const origin = resolveAppOrigin(req);
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo: `${origin}/reset-password` },
    });

    if (error) {
      // Anti-enumeration: return identical success if user doesn't exist
      if (/user not found|no user/i.test(error.message)) {
        return NextResponse.json({ ok: true, via: "smtp" });
      }
      console.error("[auth/send-password-reset] generateLink failed", { status: error.status });
      return NextResponse.json(
        { ok: false, error: "Could not generate password reset link." },
        { status: 500 }
      );
    }

    const tokenHash = data?.properties?.hashed_token;
    const customUrl = tokenHash
      ? `${origin}/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`
      : data?.properties?.action_link;

    if (!customUrl) {
      return NextResponse.json(
        { ok: false, error: "Could not build password reset link." },
        { status: 500 }
      );
    }

    const meta = (data?.user?.user_metadata as Record<string, unknown> | undefined) ?? {};
    let recipientName =
      (typeof meta.full_name === "string" ? meta.full_name.trim() : "") ||
      (typeof meta.name === "string" ? meta.name.trim() : "");

    if (!recipientName && data?.user?.id) {
      const { data: prof } = await admin
        .from("profiles")
        .select("display_name")
        .eq("uid", data.user.id)
        .maybeSingle();
      if (prof?.display_name && typeof prof.display_name === "string") {
        recipientName = prof.display_name.trim();
      }
    }

    const result = await sendTemplateEmail(
      "password_reset",
      email,
      { name: recipientName || undefined, actionUrl: customUrl, appUrl: origin },
      `pw_reset_${email}_${Date.now()}`
    );
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Failed to send password reset email." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, via: "smtp" });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not process password reset request." },
      { status: 400 }
    );
  }
}
