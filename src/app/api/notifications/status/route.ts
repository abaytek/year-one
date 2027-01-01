import { NextResponse } from "next/server";
import { getAfroMessageConfig, getSmtpConfig, maskEmail } from "@/lib/server/env";
import { isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { verifySmtpConnection } from "@/lib/server/email.service";
import { requireAuthenticatedUser } from "@/lib/server/auth-action";
import { getAdminActor } from "@/lib/admin/server-auth";

export async function GET(req: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const adminActor = await getAdminActor();
  const isAdmin = Boolean(adminActor);
  const url = new URL(req.url);
  const checkSmtp = isAdmin && url.searchParams.get("verify") === "true";

  const smtp = getSmtpConfig();
  const sms = getAfroMessageConfig();

  let smtpVerified: boolean | null = null;
  let smtpError: string | undefined;
  if (checkSmtp && smtp) {
    const res = await verifySmtpConnection();
    smtpVerified = res.ok;
    smtpError = res.error;
  }

  return NextResponse.json({
    smtp: {
      configured: Boolean(smtp),
      host: isAdmin && smtp ? smtp.host : null,
      port: isAdmin && smtp ? smtp.port : null,
      secure: isAdmin && smtp ? smtp.secure : null,
      fromMasked: isAdmin && smtp ? maskEmail(smtp.fromEmail) : null,
      verified: smtpVerified,
      error: smtpError,
    },
    sms: {
      configured: Boolean(sms),
      hasSenderId: isAdmin ? Boolean(sms?.senderId) : false,
      hasIdentifierId: isAdmin ? Boolean(sms?.identifierId) : false,
      hasCallbackUrl: isAdmin ? Boolean(sms?.callbackUrl) : false,
    },
    supabaseAdminConfigured: isAdmin ? isSupabaseAdminConfigured() : false,
    cronSecretConfigured: isAdmin ? Boolean(process.env.CRON_SECRET) : false,
  });
}
