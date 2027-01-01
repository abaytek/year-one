import { NextResponse } from "next/server";
import { z } from "zod";
import { sendTemplateEmail } from "@/lib/server/email.service";
import { sendSms } from "@/lib/server/sms.service";
import {
  checkRateLimitShared,
  requireAuthenticatedUser,
  resolveAppOrigin,
  verifySameOrigin,
} from "@/lib/server/auth-action";

const sendSchema = z.object({
  channel: z.enum(["email", "sms"]),
  category: z.enum([
    "welcome",
    "verification",
    "password_reset",
    "security",
    "habit_reminder",
    "challenge_reminder",
    "daily_summary",
    "weekly_summary",
    "milestone",
  ]),
  to: z.string().min(4).max(160),
  name: z.string().max(120).optional(),
  title: z.string().max(160).optional(),
  detail: z.string().max(600).optional(),
  items: z.array(z.string().max(160)).max(20).optional(),
  actionUrl: z.string().url().optional(),
  stats: z
    .array(z.object({ label: z.string().max(40), value: z.string().max(40) }))
    .max(6)
    .optional(),
  idempotencyKey: z.string().max(180).optional(),
});

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
    }
    const auth = await requireAuthenticatedUser();
    if (!auth.ok) return auth.response;

    const limit = await checkRateLimitShared(`ntf_send:${auth.user.id}`, 20, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many notification requests. Please wait before retrying." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const raw = await req.json();
    const parsed = sendSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid notification payload." },
        { status: 400 }
      );
    }

    const origin = resolveAppOrigin(req);

    const d = parsed.data;
    // Prevent using email channel as an open relay to arbitrary third-party addresses
    if (d.channel === "email" && d.to.trim().toLowerCase() !== auth.user.email.toLowerCase()) {
      return NextResponse.json(
        { ok: false, error: "Email notifications can only be sent to your verified account address." },
        { status: 403 }
      );
    }
    if (d.channel === "email") {
      const result = await sendTemplateEmail(
        d.category,
        d.to,
        {
          name: d.name,
          appUrl: origin,
          actionUrl: d.actionUrl,
          title: d.title,
          detail: d.detail,
          items: d.items,
          stats: d.stats,
        },
        d.idempotencyKey
      );
      return NextResponse.json(result, { status: result.ok ? 200 : 502 });
    }

    // SMS concise summary message
    const listText = d.items && d.items.length > 0 ? `: ${d.items.slice(0, 3).join(", ")}` : "";
    const smsText = (
      `Year One — ${d.title || d.category.replace("_", " ")}${listText}` +
      (d.detail ? `. ${d.detail}` : "")
    ).slice(0, 320);

    const result = await sendSms({
      to: d.to,
      message: smsText,
      category: d.category,
      idempotencyKey: d.idempotencyKey,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not process notification request." },
      { status: 500 }
    );
  }
}
