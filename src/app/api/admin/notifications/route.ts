import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/server-auth";
import { logAdminAction } from "@/lib/admin/audit";
import { sendEmail } from "@/lib/server/email.service";
import { sendSms } from "@/lib/server/sms.service";
import { generateId } from "@/lib/utils";

const sendSchema = z.object({
  title: z.string().trim().min(2).max(160),
  message: z.string().trim().min(4).max(1200),
  channel: z.enum(["in_app", "email", "sms", "multi"]),
  targetScope: z.enum(["all", "user", "group", "challenge"]),
  targetId: z.string().max(120).optional(),
  href: z.string().max(200).optional(),
  scheduledFor: z.string().optional(),
  idempotencyKey: z.string().min(6).max(120),
  confirmed: z.literal(true),
});

export async function GET() {
  const gate = await requireAdminApi("notifications.manage");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { data, error } = await admin
    .from("admin_announcements")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, announcements: data ?? [] });
}

export async function POST(req: Request) {
  const gate = await requireAdminApi("notifications.manage");
  if (!gate.ok) return gate.response;
  const { actor, admin } = gate;

  const raw = await req.json().catch(() => null);
  const parsed = sendSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Explicit confirmation and valid message details are required." },
      { status: 400 }
    );
  }
  const d = parsed.data;

  // Duplicate-send safeguard via idempotency_key
  const { data: existing } = await admin
    .from("admin_announcements")
    .select("id")
    .eq("idempotency_key", d.idempotencyKey)
    .maybeSingle();
  if (existing) {
    return NextResponse.json(
      { ok: false, error: "This announcement has already been queued/sent (duplicate prevented)." },
      { status: 409 }
    );
  }

  // Resolve target recipients
  let recipients: Array<{ uid: string; email: string; displayName: string }> = [];
  if (d.targetScope === "user" && d.targetId) {
    const { data: p } = await admin
      .from("profiles")
      .select("uid, email, display_name")
      .eq("uid", d.targetId)
      .maybeSingle();
    if (p) recipients = [{ uid: p.uid, email: p.email, displayName: p.display_name }];
  } else if (d.targetScope === "challenge" && d.targetId) {
    const { data: chs } = await admin
      .from("challenges")
      .select("user_id")
      .eq("template_id", d.targetId)
      .eq("status", "active");
    const uids = Array.from(new Set((chs ?? []).map((c) => c.user_id as string)));
    if (uids.length > 0) {
      const { data: ps } = await admin
        .from("profiles")
        .select("uid, email, display_name")
        .in("uid", uids);
      recipients = (ps ?? []).map((p) => ({ uid: p.uid, email: p.email, displayName: p.display_name }));
    }
  } else if (d.targetScope === "group" && d.targetId) {
    const { data: ps } = await admin
      .from("profiles")
      .select("uid, email, display_name")
      .eq("role", d.targetId)
      .limit(500);
    recipients = (ps ?? []).map((p) => ({ uid: p.uid, email: p.email, displayName: p.display_name }));
  } else {
    const { data: ps } = await admin
      .from("profiles")
      .select("uid, email, display_name")
      .eq("account_status", "active")
      .limit(500);
    recipients = (ps ?? []).map((p) => ({ uid: p.uid, email: p.email, displayName: p.display_name }));
  }

  const annId = generateId("ann");
  const isScheduled = Boolean(d.scheduledFor && new Date(d.scheduledFor).getTime() > Date.now() + 30000);

  if (isScheduled) {
    await admin.from("admin_announcements").insert({
      id: annId,
      title: d.title,
      message: d.message,
      channel: d.channel,
      target_scope: d.targetScope,
      target_id: d.targetId ?? null,
      target_count: recipients.length,
      status: "scheduled",
      idempotency_key: d.idempotencyKey,
      scheduled_for: d.scheduledFor,
      created_by: actor.uid,
    });
    await logAdminAction({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "announcement_scheduled",
      targetEntity: "admin_announcement",
      targetId: annId,
      metadata: { channel: d.channel, targetScope: d.targetScope, count: recipients.length },
    });
    return NextResponse.json({ ok: true, id: annId, status: "scheduled", targetCount: recipients.length });
  }

  let inAppSent = 0;
  let emailSent = 0;
  let emailFailed = 0;
  let smsSent = 0;
  let smsFailed = 0;

  if (d.channel === "in_app" || d.channel === "multi") {
    const rows = recipients.map((r) => ({
      id: generateId("ntf"),
      user_id: r.uid,
      title: d.title,
      message: d.message,
      type: "info",
      read: false,
      href: d.href || "/dashboard",
    }));
    if (rows.length > 0) {
      const { error } = await admin.from("notifications").insert(rows);
      if (!error) inAppSent = rows.length;
    }
  }

  if (d.channel === "email" || d.channel === "multi") {
    const safeTitle = d.title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const safeMsg = d.message
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br/>");
    const html = `<!DOCTYPE html><html><body style="margin:0;padding:32px;background:#0B0B10;color:#F5F5F7;font-family:system-ui,sans-serif;"><div style="max-width:560px;margin:0 auto;background:#14141A;border:1px solid #262630;border-radius:16px;overflow:hidden;"><div style="height:4px;background:linear-gradient(90deg,#1919B6,#4748CF,#8B5CF6);"></div><div style="padding:28px 32px;"><p style="margin:0 0 12px;font-size:12px;letter-spacing:0.16em;font-weight:700;color:#A78BFA;">Year One</p><h1 style="margin:0 0 14px;font-size:22px;color:#F5F5F7;">${safeTitle}</h1><p style="margin:0;font-size:14px;line-height:1.65;color:#C6C6D2;">${safeMsg}</p></div><div style="padding:14px 32px;background:#101016;border-top:1px solid #23232D;font-size:11px;color:#7E7E8F;">Announcement from Year One</div></div></body></html>`;

    for (const r of recipients) {
      if (!r.email) continue;
      const res = await sendEmail({
        to: r.email,
        subject: d.title,
        html,
        text: `${d.title}\n\n${d.message}`,
        idempotencyKey: `ann_${annId}_${r.uid}`,
      });
      if (res.ok) emailSent += 1;
      else emailFailed += 1;
    }
  }

  if (d.channel === "sms" || d.channel === "multi") {
    const { data: settingsRows } = await admin
      .from("user_settings")
      .select("user_id, notifications")
      .in("user_id", recipients.map((r) => r.uid));
    const phoneMap = new Map<string, string>();
    for (const sr of settingsRows ?? []) {
      const n = sr.notifications as Record<string, unknown> | null;
      if (n?.smsEnabled && typeof n.smsPhone === "string" && n.smsPhone.trim()) {
        phoneMap.set(sr.user_id as string, n.smsPhone.trim());
      }
    }
    for (const r of recipients) {
      const phone = phoneMap.get(r.uid);
      if (!phone) continue;
      const res = await sendSms({
        to: phone,
        message: `${d.title}: ${d.message}`,
        idempotencyKey: `ann_sms_${annId}_${r.uid}`,
        category: "habit_reminder",
      });
      if (res.ok) smsSent += 1;
      else smsFailed += 1;
    }
  }

  const stats = { inAppSent, emailSent, emailFailed, smsSent, smsFailed };
  await admin.from("admin_announcements").insert({
    id: annId,
    title: d.title,
    message: d.message,
    channel: d.channel,
    target_scope: d.targetScope,
    target_id: d.targetId ?? null,
    target_count: recipients.length,
    status: "sent",
    idempotency_key: d.idempotencyKey,
    sent_at: new Date().toISOString(),
    stats,
    created_by: actor.uid,
  });

  await logAdminAction({
    actorId: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "bulk_notification_sent",
    targetEntity: "admin_announcement",
    targetId: annId,
    metadata: { channel: d.channel, targetScope: d.targetScope, ...stats },
  });

  return NextResponse.json({ ok: true, id: annId, status: "sent", targetCount: recipients.length, stats });
}
