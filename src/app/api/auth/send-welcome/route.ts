import { NextResponse } from "next/server";
import { z } from "zod";
import { getSmtpConfig } from "@/lib/server/env";
import { sendTemplateEmail } from "@/lib/server/email.service";
import {
  checkRateLimitShared,
  getClientIp,
  requireAuthenticatedUser,
  resolveAppOrigin,
  verifySameOrigin,
} from "@/lib/server/auth-action";

const schema = z.object({
  email: z.string().email().max(160),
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
      return NextResponse.json({ ok: false, error: "Invalid origin." }, { status: 403 });
    }
    const auth = await requireAuthenticatedUser();
    if (!auth.ok) return auth.response;

    const ip = getClientIp(req);
    const email = auth.user.email.trim().toLowerCase();
    const limit = await checkRateLimitShared(`welcome:${ip}:${email}`, 2, 60 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ ok: false, error: "Rate limited." }, { status: 429 });
    }

    if (!getSmtpConfig()) {
      return NextResponse.json({ ok: false, skipped: true, reason: "SMTP_NOT_CONFIGURED" });
    }

    const origin = resolveAppOrigin(req);
    const result = await sendTemplateEmail(
      "welcome",
      email,
      {
        name: parsed.data.name,
        appUrl: origin,
        items: [
          "Create your first measurable goal",
          "Plan daily actions in the Task Canvas",
          "Explore habits & structured challenges",
        ],
      },
      `welcome_${email}`
    );

    return NextResponse.json({ ok: result.ok, via: "smtp" });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
