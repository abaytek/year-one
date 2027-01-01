import crypto from "crypto";
import { getAfroMessageConfig, maskPhone } from "./env";

export interface SmsSendResult {
  ok: boolean;
  messageId?: string;
  recipientMasked: string;
  error?: string;
}

// Lightweight per-process idempotency guard against duplicate retries
const recentKeys = new Map<string, number>();
const IDEMPOTENCY_TTL_MS = 60 * 60 * 1000;

function checkAndRecordKey(key?: string): boolean {
  if (!key) return true;
  const now = Date.now();
  // Prune expired keys periodically
  if (recentKeys.size > 500) {
    for (const [k, ts] of recentKeys) {
      if (now - ts > IDEMPOTENCY_TTL_MS) recentKeys.delete(k);
    }
  }
  const existing = recentKeys.get(key);
  if (existing && now - existing < IDEMPOTENCY_TTL_MS) {
    return false;
  }
  recentKeys.set(key, now);
  return true;
}

/**
 * Validates & normalizes Ethiopian local numbers (09..., 07..., 2519..., +251...)
 * and standard international E.164 phone numbers.
 */
export function normalizePhoneNumber(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  // Ethiopian local: 09xxxxxxxx or 07xxxxxxxx
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }
  // Ethiopian without leading 0: 9xxxxxxxx or 7xxxxxxxx
  if (/^[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned}`;
  }
  // Ethiopian without +: 2519xxxxxxxx or 2517xxxxxxxx
  if (/^251[79]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  // Ethiopian E.164
  if (/^\+251[79]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  // General international E.164
  if (/^\+[1-9]\d{6,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function sendSms(params: {
  to: string;
  message: string;
  category: string;
  idempotencyKey?: string;
  isSensitiveOtp?: boolean;
}): Promise<SmsSendResult> {
  const normalized = normalizePhoneNumber(params.to);
  const masked = normalized ? maskPhone(normalized) : "***";

  if (!normalized) {
    return {
      ok: false,
      recipientMasked: masked,
      error: "Invalid phone number. Use Ethiopian (+2519.../09.../07...) or E.164 format.",
    };
  }

  const cfg = getAfroMessageConfig();
  if (!cfg) {
    return {
      ok: false,
      recipientMasked: masked,
      error: "AfroMessage SMS credentials are not configured on the server.",
    };
  }

  if (!checkAndRecordKey(params.idempotencyKey)) {
    return {
      ok: true,
      recipientMasked: masked,
      error: undefined,
      messageId: "duplicate_skipped",
    };
  }

  const payload: Record<string, string> = {
    to: normalized,
    message: params.message,
  };
  if (cfg.senderId) payload.sender = cfg.senderId;
  if (cfg.identifierId) payload.from = cfg.identifierId;
  if (cfg.callbackUrl) payload.callback = cfg.callbackUrl;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(cfg.apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status === 429) {
      return {
        ok: false,
        recipientMasked: masked,
        error: "SMS provider rate limit reached. Please try again shortly.",
      };
    }

    const body = (await res.json().catch(() => null)) as {
      acknowledge?: string;
      response?: { message_id?: string; errors?: string[] };
    } | null;

    if (!res.ok || body?.acknowledge !== "success") {
      // Never log credentials, tokens, or OTP codes
      console.error("[sms.service] AfroMessage rejected send", {
        category: params.category,
        to: masked,
        status: res.status,
        ack: body?.acknowledge || "unknown",
      });
      return {
        ok: false,
        recipientMasked: masked,
        error: "SMS provider rejected the message. Check sender ID and balance.",
      };
    }

    return {
      ok: true,
      recipientMasked: masked,
      messageId: body?.response?.message_id,
    };
  } catch (err) {
    console.error("[sms.service] AfroMessage request failed", {
      category: params.category,
      to: masked,
      code: (err as Error)?.name || "FETCH_ERROR",
    });
    return {
      ok: false,
      recipientMasked: masked,
      error: "Could not reach SMS provider.",
    };
  }
}

export async function sendOtpSms(
  to: string,
  code: string,
  idempotencyKey?: string
): Promise<SmsSendResult> {
  return sendSms({
    to,
    message: `Your Year One verification code is ${code}. It expires in 10 minutes. Do not share this code.`,
    category: "otp",
    idempotencyKey,
    isSensitiveOtp: true,
  });
}
