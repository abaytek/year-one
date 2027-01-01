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

const testSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    to: z.string().email(),
    name: z.string().max(120).optional(),
  }),
  z.object({
    channel: z.literal("sms"),
    to: z.string().min(7).max(24),
  }),
]);

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
    }
    const auth = await requireAuthenticatedUser();
    if (!auth.ok) return auth.response;

    const limit = await checkRateLimitShared(`ntf_test:${auth.user.id}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many test notifications. Please wait a few minutes." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const raw = await req.json();
    const parsed = testSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Please provide a valid recipient email or phone number." },
        { status: 400 }
      );
    }

    const origin = resolveAppOrigin(req);

    if (parsed.data.channel === "email") {
      if (parsed.data.to.trim().toLowerCase() !== auth.user.email.toLowerCase()) {
        return NextResponse.json(
          { ok: false, error: "Test emails can only be sent to your own account email." },
          { status: 403 }
        );
      }
      const result = await sendTemplateEmail(
        "test",
        parsed.data.to,
        { name: parsed.data.name, appUrl: origin },
        `test_email_${Date.now()}`
      );
      return NextResponse.json(result, { status: result.ok ? 200 : 502 });
    }

    const result = await sendSms({
      to: parsed.data.to,
      message: "Year One test SMS: your AfroMessage integration is working.",
      category: "test",
      idempotencyKey: `test_sms_${Math.floor(Date.now() / 60000)}`,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
