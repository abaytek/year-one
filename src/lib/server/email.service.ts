import nodemailer, { type Transporter } from "nodemailer";
import { getSmtpConfig, maskEmail } from "./env";
import { buildTemplateEmail, type EmailTemplateKind } from "./email-templates";

let cachedTransporter: Transporter | null = null;
let cachedConfigKey = "";

export interface EmailSendResult {
  ok: boolean;
  messageId?: string;
  recipientMasked: string;
  error?: string;
}

function getTransporter(): { transporter: Transporter; from: string; replyTo?: string } | null {
  const cfg = getSmtpConfig();
  if (!cfg) return null;

  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}`;
  if (!cachedTransporter || cachedConfigKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.password,
      },
      requireTLS: !cfg.secure && cfg.port === 587,
      connectionTimeout: 12000,
      socketTimeout: 15000,
    });
    cachedConfigKey = key;
  }

  return {
    transporter: cachedTransporter,
    from: `"${cfg.fromName.replace(/"/g, "")}" <${cfg.fromEmail}>`,
    replyTo: cfg.replyTo,
  };
}

export async function verifySmtpConnection(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const ctx = getTransporter();
  if (!ctx) {
    return { ok: false, error: "SMTP credentials are not configured on the server." };
  }
  try {
    await ctx.transporter.verify();
    return { ok: true };
  } catch (err) {
    console.error("[email.service] SMTP verify failed:", (err as Error)?.name || "Error");
    return { ok: false, error: "Could not authenticate with SMTP server." };
  }
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  const to = params.to.trim();
  const masked = maskEmail(to);
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { ok: false, recipientMasked: masked, error: "Invalid recipient email address." };
  }

  const ctx = getTransporter();
  if (!ctx) {
    return {
      ok: false,
      recipientMasked: masked,
      error: "Email service is not configured on the server.",
    };
  }

  try {
    const info = await ctx.transporter.sendMail({
      from: ctx.from,
      to,
      replyTo: ctx.replyTo,
      subject: params.subject,
      html: params.html,
      text: params.text,
      headers: params.idempotencyKey
        ? { "X-Year-One-Key": params.idempotencyKey }
        : undefined,
    });
    return { ok: true, messageId: info.messageId, recipientMasked: masked };
  } catch (err) {
    // Log metadata only — never credentials or sensitive message bodies
    console.error("[email.service] sendMail failed", {
      to: masked,
      code: (err as { code?: string })?.code || "SEND_ERROR",
    });
    return {
      ok: false,
      recipientMasked: masked,
      error: "Email delivery failed. Check SMTP configuration.",
    };
  }
}

export async function sendTemplateEmail(
  kind: EmailTemplateKind,
  to: string,
  data: Parameters<typeof buildTemplateEmail>[1] = {},
  idempotencyKey?: string
): Promise<EmailSendResult> {
  const { subject, html, text } = buildTemplateEmail(kind, data);
  return sendEmail({ to, subject, html, text, idempotencyKey });
}
