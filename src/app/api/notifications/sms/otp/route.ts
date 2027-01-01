import { NextResponse } from "next/server";
import { z } from "zod";
import { generateOtpCode, normalizePhoneNumber, sendOtpSms } from "@/lib/server/sms.service";
import {
  checkRateLimitShared,
  getClientIp,
  requireAuthenticatedUser,
  verifySameOrigin,
} from "@/lib/server/auth-action";

const otpSchema = z.object({
  phone: z.string().min(7).max(24),
});

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
    }
    const auth = await requireAuthenticatedUser();
    if (!auth.ok) return auth.response;

    const raw = await req.json();
    const parsed = otpSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid phone number." },
        { status: 400 }
      );
    }

    const normalized = normalizePhoneNumber(parsed.data.phone);
    if (!normalized) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid phone format. Use +2519..., 09..., 07..., or E.164 international format.",
        },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const [uLimit, pLimit, ipLimit] = await Promise.all([
      checkRateLimitShared(`otp_u:${auth.user.id}`, 5, 15 * 60 * 1000),
      checkRateLimitShared(`otp_p:${normalized}`, 3, 15 * 60 * 1000),
      checkRateLimitShared(`otp_ip:${ip}`, 8, 15 * 60 * 1000),
    ]);
    if (!uLimit.allowed || !pLimit.allowed || !ipLimit.allowed) {
      const retry = Math.max(uLimit.retryAfterSec, pLimit.retryAfterSec, ipLimit.retryAfterSec);
      return NextResponse.json(
        { ok: false, error: "Too many OTP requests. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(retry) } }
      );
    }

    // Never return or log the OTP code itself!
    const code = generateOtpCode();
    const windowKey = `otp_${normalized}_${Math.floor(Date.now() / 60000)}`;
    const result = await sendOtpSms(normalized, code, windowKey);

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error, recipientMasked: result.recipientMasked },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      recipientMasked: result.recipientMasked,
      messageId: result.messageId,
      normalizedPhone: normalized,
      note: "Verification code sent via SMS. Note: server-side OTP verification store requires a persistent store (Supabase / Redis) in production.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not send verification code." },
      { status: 500 }
    );
  }
}
