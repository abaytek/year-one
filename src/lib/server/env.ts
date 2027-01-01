/**
 * Server-only environment resolver supporting existing `.env` names and
 * standardized aliases. Never import this file from Client Components.
 */

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromEmail: string;
  fromName: string;
  replyTo?: string;
}

export interface AfroMessageConfig {
  apiUrl: string;
  token: string;
  senderId?: string;
  identifierId?: string;
  callbackUrl?: string;
}

export function getSmtpConfig(): SmtpConfig | null {
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const password = (process.env.SMTP_PASSWORD || process.env.SMTP_PASS || "").trim();

  if (!host || !user || !password || !Number.isFinite(port)) {
    return null;
  }

  const rawFrom = (
    process.env.SMTP_FROM_EMAIL ||
    process.env.EMAIL_FROM ||
    user
  ).trim();

  let fromEmail = user;
  let fromName = (process.env.SMTP_FROM_NAME || "Year One").trim();

  // Support "Brand Name <email@domain.com>" format in EMAIL_FROM
  const angleMatch = rawFrom.match(/^([^<]+)<([^>]+)>$/);
  if (angleMatch) {
    fromName = process.env.SMTP_FROM_NAME?.trim() || angleMatch[1].trim();
    fromEmail = angleMatch[2].trim();
  } else if (rawFrom) {
    fromEmail = rawFrom;
  }

  return {
    host,
    port,
    secure,
    user,
    password,
    fromEmail,
    fromName,
    replyTo: (process.env.EMAIL_REPLY_TO || "").trim() || undefined,
  };
}

export function getAfroMessageConfig(): AfroMessageConfig | null {
  const token = (
    process.env.AFROMESSAGE_TOKEN ||
    process.env.AFROMESSAGE_API_KEY ||
    ""
  ).trim();
  if (!token) return null;

  const apiUrl = (
    process.env.AFROMESSAGE_API_URL || "https://api.afromessage.com/api/send"
  ).trim();

  const senderId = (
    process.env.AFROMESSAGE_SENDER_ID ||
    process.env.AFROMESSAGE_SENDER_NAME ||
    ""
  ).trim();

  const identifierId = (process.env.AFROMESSAGE_IDENTIFIER_ID || "").trim();
  const callbackUrl = (process.env.AFROMESSAGE_CALLBACK_URL || "").trim();

  return {
    apiUrl,
    token,
    senderId: senderId || undefined,
    identifierId: identifierId || undefined,
    callbackUrl: callbackUrl || undefined,
  };
}

export function getOwnerEmail(): string {
  return (process.env.NEXT_PUBLIC_OWNER_EMAIL || "").trim().toLowerCase();
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  if (local.length <= 2) return `*@${domain}`;
  return `${local.slice(0, 2)}${"*".repeat(Math.min(4, local.length - 2))}@${domain}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 5) return "***";
  return `${clean.slice(0, 4)}${"*".repeat(Math.max(2, clean.length - 6))}${clean.slice(-2)}`;
}
