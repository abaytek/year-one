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
  name: z.string().max(120).optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
    }
    const email = parsed.data.email.toLowerCase();
    const ip = getClientIp(req);

    const [ipLimit, emailLimit] = await Promise.all([
      checkRateLimitShared(`vf_ip:${ip}`, 10, 15 * 60 * 1000),
      checkRateLimitShared(`vf_em:${email}`, 4, 15 * 60 * 1000),
    ]);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retry = Math.max(ipLimit.retryAfterSec, emailLimit.retryAfterSec);
      return NextResponse.json(
        { ok: false, error: "Too many verification requests. Please wait a few minutes." },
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
            "Custom SMTP verification links require SUPABASE_SERVICE_ROLE_KEY in your server environment.",
        },
        { status: 503 }
      );
    }

    const origin = resolveAppOrigin(req);
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo: `${origin}/verify-email` },
    });

    if (error) {
      if (/user not found|no user/i.test(error.message)) {
        return NextResponse.json({ ok: true, via: "smtp" });
      }
      console.error("[auth/send-verification] generateLink failed", { status: error.status });
      return NextResponse.json(
        { ok: false, error: "Could not generate verification link." },
        { status: 500 }
      );
    }

    if (data?.user?.email_confirmed_at) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }

    const tokenHash = data?.properties?.hashed_token;
    const customUrl = tokenHash
      ? `${origin}/verify-email?token_hash=${encodeURIComponent(tokenHash)}&type=magiclink`
      : data?.properties?.action_link;

    if (!customUrl) {
      return NextResponse.json(
        { ok: false, error: "Could not build verification link." },
        { status: 500 }
      );
    }

    const meta = (data?.user?.user_metadata as Record<string, unknown> | undefined) ?? {};
    let recipientName =
      parsed.data.name?.trim() ||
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
      "verification",
      email,
      { name: recipientName || undefined, actionUrl: customUrl, appUrl: origin },
      `verify_${email}_${Date.now()}`
    );
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Failed to send verification email." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, via: "smtp" });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not send verification email." },
      { status: 400 }
    );
  }
}
