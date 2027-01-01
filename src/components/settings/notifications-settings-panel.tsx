"use client";

import * as React from "react";
import {
  Bell,
  CheckCircle2,
  Mail,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  listNotificationDeliveryLogs,
  recordNotificationDeliveryLog,
} from "@/lib/services/notification-logs.service";
import type { NotificationDeliveryLog, NotificationPreferences } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TimePicker } from "@/components/ui/time-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

interface ProviderStatus {
  smtp: {
    configured: boolean;
    host: string | null;
    port: number | null;
    secure: boolean | null;
    fromMasked: string | null;
    verified: boolean | null;
    error?: string;
  };
  sms: {
    configured: boolean;
    hasSenderId: boolean;
    hasIdentifierId: boolean;
    hasCallbackUrl: boolean;
  };
  supabaseAdminConfigured?: boolean;
  cronSecretConfigured: boolean;
}

interface NotificationsSettingsPanelProps {
  onUpdateNotifications: (next: NotificationPreferences) => Promise<void>;
}

export function NotificationsSettingsPanel({
  onUpdateNotifications,
}: NotificationsSettingsPanelProps) {
  const { user, profile } = useAuth();
  const { settings } = useData();
  const notif = settings.notifications;

  const [phoneDraft, setPhoneDraft] = React.useState(notif.smsPhone ?? "");
  const [status, setStatus] = React.useState<ProviderStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = React.useState(false);
  const [testingEmail, setTestingEmail] = React.useState(false);
  const [testingSms, setTestingSms] = React.useState(false);
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [logs, setLogs] = React.useState<NotificationDeliveryLog[]>([]);

  const ownerEmail = (process.env.NEXT_PUBLIC_OWNER_EMAIL || "").trim().toLowerCase();
  const isAdminViewer = Boolean(
    user?.email && (!ownerEmail || user.email.toLowerCase() === ownerEmail)
  );

  const patch = (partial: Partial<NotificationPreferences>) =>
    void onUpdateNotifications({ ...notif, ...partial });

  const loadStatus = React.useCallback(async (verify = false) => {
    setCheckingStatus(true);
    try {
      const res = await fetch(`/api/notifications/status${verify ? "?verify=true" : ""}`);
      if (res.ok) {
        const data = (await res.json()) as ProviderStatus;
        setStatus(data);
        if (verify) {
          if (data.smtp.verified) toast.success("Google SMTP verified successfully");
          else if (data.smtp.configured) toast.error(data.smtp.error || "SMTP verification failed");
        }
      }
    } catch {
      if (verify) toast.error("Could not reach notification diagnostics endpoint.");
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  const loadLogs = React.useCallback(async () => {
    if (!user) return;
    try {
      const list = await listNotificationDeliveryLogs(user.uid);
      setLogs(list);
    } catch {
      // Non-fatal if rules aren't deployed yet
    }
  }, [user]);

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      void loadStatus(false);
      void loadLogs();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadLogs, loadStatus]);

  const handleTestEmail = async () => {
    if (!user?.email) return;
    setTestingEmail(true);
    try {
      const res = await fetch("/api/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "email",
          to: user.email,
          name: profile?.displayName || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        recipientMasked?: string;
        messageId?: string;
        error?: string;
      };
      await recordNotificationDeliveryLog(user.uid, {
        channel: "email",
        category: "test",
        status: data.ok ? "sent" : "failed",
        recipientMasked: data.recipientMasked || "***",
        providerMessageId: data.messageId,
        errorSummary: data.error,
      }).catch(() => {});
      await loadLogs();
      if (data.ok) toast.success("Test email sent! Check your inbox.");
      else toast.error(data.error || "Test email failed.");
    } catch {
      toast.error("Failed calling email test endpoint.");
    } finally {
      setTestingEmail(false);
    }
  };

  const handleTestSms = async () => {
    if (!user) return;
    if (!phoneDraft.trim()) {
      toast.error("Enter a phone number first.");
      return;
    }
    setTestingSms(true);
    try {
      const res = await fetch("/api/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "sms", to: phoneDraft.trim() }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        recipientMasked?: string;
        messageId?: string;
        error?: string;
      };
      await recordNotificationDeliveryLog(user.uid, {
        channel: "sms",
        category: "test",
        status: data.ok ? "sent" : "failed",
        recipientMasked: data.recipientMasked || "***",
        providerMessageId: data.messageId,
        errorSummary: data.error,
      }).catch(() => {});
      await loadLogs();
      if (data.ok) toast.success("Test SMS sent via AfroMessage!");
      else toast.error(data.error || "Test SMS failed.");
    } catch {
      toast.error("Failed calling SMS test endpoint.");
    } finally {
      setTestingSms(false);
    }
  };

  const handleSendOtp = async () => {
    if (!user) return;
    if (!phoneDraft.trim()) {
      toast.error("Enter your phone number first.");
      return;
    }
    setSendingOtp(true);
    try {
      const res = await fetch("/api/notifications/sms/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneDraft.trim() }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        normalizedPhone?: string;
        recipientMasked?: string;
        messageId?: string;
        error?: string;
      };
      await recordNotificationDeliveryLog(user.uid, {
        channel: "sms",
        category: "otp",
        status: data.ok ? "sent" : "failed",
        recipientMasked: data.recipientMasked || "***",
        providerMessageId: data.messageId,
        errorSummary: data.error,
      }).catch(() => {});
      await loadLogs();
      if (data.ok) {
        if (data.normalizedPhone) {
          setPhoneDraft(data.normalizedPhone);
          patch({ smsPhone: data.normalizedPhone });
        }
        toast.success(`Verification OTP sent to ${data.recipientMasked}`);
      } else {
        toast.error(data.error || "Could not send OTP.");
      }
    } catch {
      toast.error("Could not reach OTP endpoint.");
    } finally {
      setSendingOtp(false);
    }
  };

  const sentEmail = logs.filter((l) => l.channel === "email" && l.status === "sent").length;
  const failedEmail = logs.filter((l) => l.channel === "email" && l.status === "failed").length;
  const sentSms = logs.filter((l) => l.channel === "sms" && l.status === "sent").length;
  const failedSms = logs.filter((l) => l.channel === "sms" && l.status === "failed").length;
  const pendingCount = logs.filter((l) => l.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Schedule & Channel Defaults */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            Delivery &amp; Schedule
          </CardTitle>
          <CardDescription>
            Choose your preferred channel, reminder window, and timezone ({settings.timezone}).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
          <div className="space-y-1.5">
            <Label>Preferred Channel</Label>
            <Select
              value={notif.preferredChannel ?? "email"}
              onValueChange={(v) =>
                patch({ preferredChannel: v as "email" | "sms" | "both" })
              }
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email (Google SMTP)</SelectItem>
                <SelectItem value="sms">SMS (AfroMessage)</SelectItem>
                <SelectItem value="both">Both Email &amp; SMS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Reminder Frequency</Label>
            <Select
              value={notif.reminderFrequency ?? "daily"}
              onValueChange={(v) =>
                patch({ reminderFrequency: v as "daily" | "weekdays" })
              }
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Every day</SelectItem>
                <SelectItem value="weekdays">Weekdays only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notif-time">Reminder Time</Label>
            <TimePicker
              id="notif-time"
              value={notif.dailyReminderTime || "08:00"}
              onChange={(val) => patch({ dailyReminderTime: val || "08:00" })}
              timeFormat={settings.timeFormat ?? "12h"}
              timezone={settings.timezone}
            />
          </div>
        </CardContent>
      </Card>

      {/* Email Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4 text-[var(--accent)]" />
            Email Notifications
          </CardTitle>
          <CardDescription>
            Delivered via your configured Google SMTP account. Account &amp; security emails remain separate from optional digests.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5 max-w-xl">
          {[
            {
              key: "emailAccount" as const,
              label: "Account & security emails",
              desc: "Welcome, verification, password reset, and security notices.",
              defaultVal: true,
            },
            {
              key: "emailHabitReminders" as const,
              label: "Habit reminders",
              desc: "Only sent for incomplete scheduled habits inside start/end dates.",
              defaultVal: true,
            },
            {
              key: "emailChallengeReminders" as const,
              label: "Challenge reminders & milestones",
              desc: "Incomplete daily challenge requirements and milestone celebrations.",
              defaultVal: true,
            },
            {
              key: "emailDailySummary" as const,
              label: "Daily summary",
              desc: "Short evening wrap-up of execution and streaks.",
              defaultVal: false,
            },
            {
              key: "emailWeeklySummary" as const,
              label: "Weekly summary",
              desc: "Weekly reflection and goal progress snapshot.",
              defaultVal: true,
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <div>
                <Label>{item.label}</Label>
                <p className="text-[11px] text-[var(--text-tertiary)]">{item.desc}</p>
              </div>
              <Switch
                checked={notif[item.key] ?? item.defaultVal}
                onCheckedChange={(v) => patch({ [item.key]: v })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* SMS Preferences (AfroMessage) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4 text-[var(--success)]" />
            SMS Notifications (AfroMessage)
          </CardTitle>
          <CardDescription>
            SMS reminders require explicit opt-in consent. Ethiopian (+2519/09/07) and E.164 international formats supported.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 max-w-xl">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="+251911223344 or 0911223344"
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
              className="font-mono text-xs"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => patch({ smsPhone: phoneDraft.trim() })}
            >
              Save Phone
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sendingOtp}
              onClick={() => void handleSendOtp()}
            >
              {sendingOtp ? "Sending..." : "Send OTP"}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
            <div>
              <Label>Enable SMS notifications (Consent)</Label>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                I consent to receive opted-in SMS messages from Year One at the number above.
              </p>
            </div>
            <Switch
              checked={Boolean(notif.smsEnabled)}
              onCheckedChange={(v) => patch({ smsEnabled: v })}
            />
          </div>

          <div className="space-y-3 pt-1">
            {[
              {
                key: "smsSecurityOtp" as const,
                label: "OTP & security alerts",
                desc: "Verification codes and critical account alerts.",
                defaultVal: true,
              },
              {
                key: "smsHabitReminders" as const,
                label: "Habit SMS reminders",
                desc: "Concise alerts for remaining daily habits.",
                defaultVal: false,
              },
              {
                key: "smsChallengeReminders" as const,
                label: "Challenge SMS reminders",
                desc: "Alerts for active challenge requirements.",
                defaultVal: false,
              },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4">
                <div>
                  <Label>{item.label}</Label>
                  <p className="text-[11px] text-[var(--text-tertiary)]">{item.desc}</p>
                </div>
                <Switch
                  disabled={!notif.smsEnabled && item.key !== "smsSecurityOtp"}
                  checked={notif[item.key] ?? item.defaultVal}
                  onCheckedChange={(v) => patch({ [item.key]: v })}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Safe Admin Provider Diagnostics & Monitoring */}
      {isAdminViewer && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                Notification Diagnostics &amp; Monitor
              </CardTitle>
              <CardDescription>
                Safe readiness checks and recent delivery logs — secrets and OTPs are never displayed.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={checkingStatus}
              onClick={() => void loadStatus(true)}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? "animate-spin" : ""}`} />
              Verify SMTP
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Provider Readiness Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Google SMTP</span>
                  {status?.smtp.configured ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Configured
                    </Badge>
                  ) : (
                    <Badge variant="danger" className="gap-1">
                      <XCircle className="h-3 w-3" />
                      Missing env
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] font-mono text-[var(--text-tertiary)]">
                  {status?.smtp.host || "—"}:{status?.smtp.port || "—"} ·{" "}
                  {status?.smtp.fromMasked || "—"}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={testingEmail || !status?.smtp.configured}
                  onClick={() => void handleTestEmail()}
                  className="h-8 text-[11px]"
                >
                  <Send className="h-3 w-3" />
                  {testingEmail ? "Sending..." : "Send Test Email"}
                </Button>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">AfroMessage SMS</span>
                  {status?.sms.configured ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Configured
                    </Badge>
                  ) : (
                    <Badge variant="danger" className="gap-1">
                      <XCircle className="h-3 w-3" />
                      Missing env
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] font-mono text-[var(--text-tertiary)]">
                  Sender ID: {status?.sms.hasSenderId ? "Set" : "Default"} · Callback:{" "}
                  {status?.sms.hasCallbackUrl ? "Set" : "None"}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={testingSms || !status?.sms.configured}
                  onClick={() => void handleTestSms()}
                  className="h-8 text-[11px]"
                >
                  <Send className="h-3 w-3" />
                  {testingSms ? "Sending..." : "Send Test SMS"}
                </Button>
              </div>
            </div>

            {/* Auth SMTP Action-Link Readiness Note */}
            {status && !status.supabaseAdminConfigured && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Welcome emails already send via Google SMTP. To enable{" "}
                <strong className="text-[var(--text-primary)]">password reset</strong> and{" "}
                <strong className="text-[var(--text-primary)]">email verification</strong>{" "}
                links via your Google SMTP, add{" "}
                <code className="font-mono text-[10px]">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
                in your server env.
              </p>
            )}

            {/* Monitoring Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono">
              {[
                { label: "Email sent", val: sentEmail, cls: "text-[var(--success)]" },
                { label: "Email failed", val: failedEmail, cls: "text-red-400" },
                { label: "SMS sent", val: sentSms, cls: "text-[var(--success)]" },
                { label: "SMS failed", val: failedSms, cls: "text-red-400" },
                { label: "Pending", val: pendingCount, cls: "text-amber-400" },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-2.5"
                >
                  <p className={`text-lg font-semibold tabular-nums ${m.cls}`}>{m.val}</p>
                  <p className="text-[9px] uppercase tracking-wider text-[var(--text-tertiary)]">
                    {m.label}
                  </p>
                </div>
              ))}
            </div>

            {/* Recent Log Table */}
            {logs.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[var(--bg-secondary)] text-[var(--text-tertiary)] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Channel</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">Recipient</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {logs.slice(0, 12).map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 uppercase font-mono">{l.channel}</td>
                        <td className="px-3 py-2 capitalize">{l.category.replace("_", " ")}</td>
                        <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                          {l.recipientMasked}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              l.status === "sent"
                                ? "success"
                                : l.status === "failed"
                                  ? "danger"
                                  : "warning"
                            }
                            className="text-[9px]"
                          >
                            {l.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 font-mono text-[var(--text-tertiary)]">
                          {l.createdAt.slice(0, 16).replace("T", " ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
