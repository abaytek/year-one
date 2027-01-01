import { NextResponse } from "next/server";
import { z } from "zod";
import { getSmtpConfig } from "@/lib/server/env";
import { sendTemplateEmail } from "@/lib/server/email.service";
import {
  checkRateLimitShared,
  getClientIp,
  resolveAppOrigin,
  verifySameOrigin,
} from "@/lib/server/auth-action";

const schema = z.object({
  email: z.string().email().max(160),
  name: z.string().max(120).optional(),
  event: z.enum(["password_changed", "email_verified", "new_signin"]),
});

const EVENT_COPY: Record<
  "password_changed" | "email_verified" | "new_signin",
  { title: string; detail: string }
> = {
  password_changed: {
    title: "Your Year One password was changed",
    detail:
      "Your password was just updated successfully. If you did not make this change, reset your password immediately from the sign-in page.",
  },
  email_verified: {
    title: "Your Year One email is verified",
    detail:
      "Thank you for confirming your email address. Your account is now verified and ready for custom reminders.",
  },
  new_signin: {
    title: "New sign-in to your Year One account",
    detail:
      "A new session signed in to your Year One workspace. If this wasn't you, update your password right away.",
  },
};

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
    }

    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid origin." }, { status: 403 });
    }
    const email = parsed.data.email.trim().toLowerCase();
    const ip = getClientIp(req);
    const limit = await checkRateLimitShared(`sec:${ip}:${email}`, 4, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ ok: false, error: "Rate limited." }, { status: 429 });
    }

    if (!getSmtpConfig()) {
      return NextResponse.json({ ok: false, skipped: true }, { status: 200 });
    }

    const copy = EVENT_COPY[parsed.data.event];
    const origin = resolveAppOrigin(req);
    const result = await sendTemplateEmail(
      "security",
      email,
      {
        name: parsed.data.name,
        title: copy.title,
        detail: copy.detail,
        appUrl: origin,
      },
      `sec_${parsed.data.event}_${email}_${Math.floor(Date.now() / 60000)}`
    );
    return NextResponse.json({ ok: result.ok, via: "smtp" });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
