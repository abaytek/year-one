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
  password: z.string().min(6, "Password must be at least 6 characters.").max(128),
  name: z.string().trim().min(1).max(120).optional(),
});

/**
 * Single-email production signup flow:
 * Uses Supabase Admin `generateLink({ type: "signup" })` to atomically create
 * the unconfirmed user and mint ONE official confirmation token without sending
 * Supabase's duplicate default email, then delivers the branded confirmation
 * email through Google SMTP.
 */
export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || "Please check your registration details.",
        },
        { status: 400 }
      );
    }

    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
    }
    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;
    const name = parsed.data.name?.trim();
    const ip = getClientIp(req);

    const [ipLimit, emailLimit] = await Promise.all([
      checkRateLimitShared(`su_ip:${ip}`, 8, 15 * 60 * 1000),
      checkRateLimitShared(`su_em:${email}`, 4, 15 * 60 * 1000),
    ]);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retry = Math.max(ipLimit.retryAfterSec, emailLimit.retryAfterSec);
      return NextResponse.json(
        { ok: false, error: "Too many signup attempts. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(retry) } }
      );
    }

    const admin = getSupabaseAdmin();
    const smtp = getSmtpConfig();
    if (!admin || !smtp) {
      return NextResponse.json(
        {
          ok: false,
          fallback: true,
          error: !admin
            ? "SUPABASE_SERVICE_ROLE_KEY is not configured."
            : "Google SMTP is not configured.",
        },
        { status: 503 }
      );
    }

    const origin = resolveAppOrigin(req);
    const { data, error } = await admin.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: {
        data: name ? { full_name: name } : undefined,
        redirectTo: `${origin}/verify-email`,
      },
    });

    if (error) {
      const msg = error.message || "";
      if (/already.*registered|already.*exists|email_exists|duplicate/i.test(msg)) {
        return NextResponse.json(
          {
            ok: false,
            code: "email_exists",
            error: "An account with this email already exists. Try signing in instead.",
          },
          { status: 409 }
        );
      }
      if (/password/i.test(msg)) {
        return NextResponse.json(
          { ok: false, error: "Password does not meet security requirements." },
          { status: 400 }
        );
      }
      console.error("[auth/signup] generateLink failed", { status: error.status });
      return NextResponse.json(
        { ok: false, error: "Could not create your account. Please try again." },
        { status: 500 }
      );
    }

    const tokenHash = data?.properties?.hashed_token;
    const verifyUrl = tokenHash
      ? `${origin}/verify-email?token_hash=${encodeURIComponent(tokenHash)}&type=signup`
      : data?.properties?.action_link;

    if (!verifyUrl) {
      return NextResponse.json(
        {
          ok: true,
          requiresEmailVerification: true,
          verificationSent: false,
          email,
          error: "Account created, but we could not build your verification link. Please click Resend.",
        },
        { status: 201 }
      );
    }

    const mailResult = await sendTemplateEmail(
      "verification",
      email,
      { name, actionUrl: verifyUrl, appUrl: origin },
      `signup_verify_${email}_${Math.floor(Date.now() / 60000)}`
    );

    if (!mailResult.ok) {
      console.error("[auth/signup] SMTP verification send failed", { error: mailResult.error });
      return NextResponse.json(
        {
          ok: true,
          requiresEmailVerification: true,
          verificationSent: false,
          email,
          error: "Account created, but sending the verification email failed. Please resend it below.",
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        requiresEmailVerification: true,
        verificationSent: true,
        email,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not complete registration. Please try again." },
      { status: 400 }
    );
  }
}
