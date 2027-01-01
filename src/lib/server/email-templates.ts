/**
 * Email-client-safe HTML templates for Year One.
 * Uses table layout + inline CSS + solid fallbacks for dark/light email clients.
 */

export type EmailTemplateKind =
  | "welcome"
  | "verification"
  | "password_reset"
  | "security"
  | "habit_reminder"
  | "challenge_reminder"
  | "daily_summary"
  | "weekly_summary"
  | "milestone"
  | "test";

interface LayoutOptions {
  preheader: string;
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderEmailLayout({
  preheader,
  eyebrow,
  heading,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerNote,
}: LayoutOptions): string {
  const safeCta =
    ctaLabel && ctaUrl
      ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 6px 0;">
        <tr>
          <td align="center" bgcolor="#4748CF" style="border-radius:10px;background-color:#4748CF;background-image:linear-gradient(135deg,#1919B6 0%,#4748CF 55%,#8B5CF6 100%);">
            <a href="${esc(ctaUrl)}" target="_blank" style="display:inline-block;padding:12px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
              ${esc(ctaLabel)}
            </a>
          </td>
        </tr>
      </table>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(heading)} — Year One</title>
</head>
<body style="margin:0;padding:0;background-color:#0B0B10;color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${esc(preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0B0B10;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#14141A;border:1px solid #262630;border-radius:18px;overflow:hidden;">
          <!-- Gradient Top Bar -->
          <tr>
            <td style="height:4px;background-color:#4748CF;background-image:linear-gradient(90deg,#1919B6 0%,#4748CF 50%,#8B5CF6 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Brand Header -->
          <tr>
            <td style="padding:26px 32px 18px 32px;border-bottom:1px solid #23232D;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:13px;font-weight:700;letter-spacing:0.16em;color:#F5F5F7;">
                    <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background-color:#629543;margin-right:8px;vertical-align:middle;"></span>Year One
                  </td>
                  <td align="right" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;letter-spacing:0.14em;color:#92929F;text-transform:uppercase;">
                    ${esc(eyebrow)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:30px 32px 28px 32px;">
              <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.25;font-weight:600;color:#F5F5F7;letter-spacing:-0.02em;">
                ${esc(heading)}
              </h1>
              <div style="font-size:14px;line-height:1.68;color:#C6C6D2;">
                ${bodyHtml}
              </div>
              ${safeCta}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:18px 32px 24px 32px;background-color:#101016;border-top:1px solid #23232D;font-size:11px;line-height:1.6;color:#7E7E8F;">
              <p style="margin:0;">${esc(footerNote || "You received this email because notifications are enabled on your Year One account.")}</p>
              <p style="margin:8px 0 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;color:#666675;">Year One &middot; Make Every Day Count</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildTemplateEmail(
  kind: EmailTemplateKind,
  data: {
    name?: string;
    appUrl?: string;
    actionUrl?: string;
    items?: string[];
    title?: string;
    detail?: string;
    stats?: Array<{ label: string; value: string }>;
  } = {}
): { subject: string; html: string; text: string } {
  const name = data.name?.trim() || "there";
  const baseUrl = data.appUrl?.trim() || "http://localhost:3000";

  const statsBlock =
    data.stats && data.stats.length > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 4px 0;background-color:#1B1B24;border:1px solid #2A2A38;border-radius:12px;">
          <tr>
            ${data.stats
              .map(
                (s) =>
                  `<td align="center" style="padding:14px 10px;">
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:18px;font-weight:700;color:#F5F5F7;">${esc(s.value)}</div>
                    <div style="font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#92929F;margin-top:3px;">${esc(s.label)}</div>
                  </td>`
              )
              .join("")}
          </tr>
        </table>`
      : "";

  const listBlock =
    data.items && data.items.length > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 4px 0;background-color:#1B1B24;border:1px solid #2A2A38;border-radius:12px;">
          ${data.items
            .map(
              (item) =>
                `<tr><td style="padding:10px 16px;border-bottom:1px solid #252532;font-size:13px;color:#E6E6EE;">&#9679;&nbsp; ${esc(item)}</td></tr>`
            )
            .join("")}
        </table>`
      : "";

  switch (kind) {
    case "welcome":
      return {
        subject: "Welcome to Year One — Make Every Day Count",
        html: renderEmailLayout({
          preheader: "Your private workspace is ready.",
          eyebrow: "Welcome",
          heading: `Welcome aboard, ${name}.`,
          bodyHtml: `<p style="margin:0 0 12px 0;">Your personal goal-tracking and daily execution workspace is live. Start small: pick one meaningful goal, add today&rsquo;s key actions, and build momentum one day at a time.</p>${listBlock}`,
          ctaLabel: "Open Dashboard",
          ctaUrl: `${baseUrl}/dashboard`,
        }),
        text: `Welcome to Year One, ${name}. Open your dashboard at ${baseUrl}/dashboard`,
      };

    case "verification":
      return {
        subject: "Verify your Year One email address",
        html: renderEmailLayout({
          preheader: "Confirm your email address to secure your account.",
          eyebrow: "Security",
          heading: "Verify your email",
          bodyHtml: `<p style="margin:0;">Hi ${esc(name)}, please verify your email address to protect your Year One account and enable email reminders.</p>`,
          ctaLabel: "Verify Email",
          ctaUrl: data.actionUrl || `${baseUrl}/settings`,
          footerNote: "If you did not create a Year One account, you can safely ignore this email.",
        }),
        text: `Verify your Year One email: ${data.actionUrl || baseUrl}`,
      };

    case "password_reset":
      return {
        subject: "Reset your Year One password",
        html: renderEmailLayout({
          preheader: "Reset instructions for your Year One account.",
          eyebrow: "Security",
          heading: "Password reset request",
          bodyHtml: `<p style="margin:0;">Hi ${esc(name)}, click below to choose a new password for your account. This link expires automatically.</p>`,
          ctaLabel: "Reset Password",
          ctaUrl: data.actionUrl || `${baseUrl}/reset-password`,
          footerNote: "If you did not request a password reset, no action is needed.",
        }),
        text: `Reset your Year One password: ${data.actionUrl || `${baseUrl}/reset-password`}`,
      };

    case "security":
      return {
        subject: data.title || "Security notice for your Year One account",
        html: renderEmailLayout({
          preheader: data.detail || "New security event detected.",
          eyebrow: "Security",
          heading: data.title || "Account security update",
          bodyHtml: `<p style="margin:0;">${esc(data.detail || `Hi ${name}, a security update occurred on your Year One account.`)}</p>`,
          ctaLabel: "Review Account Settings",
          ctaUrl: `${baseUrl}/settings`,
        }),
        text: data.detail || "A security update occurred on your Year One account.",
      };

    case "habit_reminder":
      return {
        subject: `Habit Reminder — ${data.items?.length || 1} remaining today`,
        html: renderEmailLayout({
          preheader: "Keep your streak alive today.",
          eyebrow: "Habit Reminder",
          heading: `Time to check in, ${name}`,
          bodyHtml: `<p style="margin:0;">You still have scheduled habits waiting for today:</p>${listBlock}`,
          ctaLabel: "Open Habit Tracker",
          ctaUrl: `${baseUrl}/habits`,
        }),
        text: `Habit reminder for ${name}: ${(data.items || []).join(", ")}. Open ${baseUrl}/habits`,
      };

    case "challenge_reminder":
      return {
        subject: data.title || "Challenge Reminder — Stay on track today",
        html: renderEmailLayout({
          preheader: data.detail || "Complete today's challenge requirements.",
          eyebrow: "Challenge",
          heading: data.title || "Don't break your challenge momentum",
          bodyHtml: `<p style="margin:0;">${esc(data.detail || `Hi ${name}, a few requirements are still open today:`)}</p>${listBlock}`,
          ctaLabel: "Open Challenge",
          ctaUrl: `${baseUrl}/habits`,
        }),
        text: `${data.title || "Challenge reminder"}: ${data.detail || ""} ${(data.items || []).join(", ")}`,
      };

    case "milestone":
      return {
        subject: data.title || "Milestone Unlocked — Year One",
        html: renderEmailLayout({
          preheader: data.detail || "You reached a meaningful milestone.",
          eyebrow: "Milestone",
          heading: data.title || "Milestone achieved!",
          bodyHtml: `<p style="margin:0;">${esc(data.detail || `Great work, ${name} — your consistency is compounding.`)}</p>${statsBlock}`,
          ctaLabel: "View Progress",
          ctaUrl: `${baseUrl}/analytics`,
        }),
        text: `${data.title || "Milestone achieved"} — ${data.detail || ""}`,
      };

    case "daily_summary":
    case "weekly_summary":
      return {
        subject:
          data.title ||
          (kind === "weekly_summary"
            ? "Your Weekly Progress Summary — Year One"
            : "Your Daily Execution Summary — Year One"),
        html: renderEmailLayout({
          preheader: data.detail || "Here is how your progress looks.",
          eyebrow: kind === "weekly_summary" ? "Weekly Review" : "Daily Summary",
          heading: data.title || `Your progress snapshot, ${name}`,
          bodyHtml: `<p style="margin:0;">${esc(data.detail || "Consistency beats intensity every single day.")}</p>${statsBlock}${listBlock}`,
          ctaLabel: "Open Analytics",
          ctaUrl: `${baseUrl}/analytics`,
        }),
        text: `${data.title || "Progress summary"}: ${data.detail || ""}`,
      };

    case "test":
    default:
      return {
        subject: "Year One — SMTP Email Test Successful",
        html: renderEmailLayout({
          preheader: "Your Google SMTP email integration is working.",
          eyebrow: "Diagnostics",
          heading: "Email delivery verified",
          bodyHtml: `<p style="margin:0;">Hi ${esc(name)}, this test message confirms that your Year One server email service is properly connected via Google SMTP with TLS authentication.</p>`,
          ctaLabel: "Return to Settings",
          ctaUrl: `${baseUrl}/settings`,
          footerNote: "Sent from your Year One Notification Settings diagnostics tool.",
        }),
        text: "Year One SMTP test successful. Your Google SMTP connection is working.",
      };
  }
}
