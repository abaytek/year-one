"use client";

import * as React from "react";
import { Bell, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

interface AnnRow {
  id: string;
  title: string;
  message: string;
  channel: string;
  target_scope: string;
  target_count: number;
  status: string;
  stats: Record<string, number>;
  created_at: string;
}

export default function AdminNotificationsPage() {
  const [history, setHistory] = React.useState<AnnRow[]>([]);
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [channel, setChannel] = React.useState<"in_app" | "email" | "sms" | "multi">("in_app");
  const [targetScope, setTargetScope] = React.useState<"all" | "user" | "group" | "challenge">("all");
  const [targetId, setTargetId] = React.useState("");
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [sending, setSending] = React.useState(false);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/notifications");
    const json = (await res.json()) as { ok?: boolean; announcements?: AnnRow[] };
    if (json.ok) setHistory(json.announcements ?? []);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/admin/notifications");
      const json = (await res.json()) as { ok?: boolean; announcements?: AnnRow[] };
      if (!cancelled && json.ok) setHistory(json.announcements ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSend = async () => {
    setSending(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          message,
          channel,
          targetScope,
          targetId: targetId || undefined,
          idempotencyKey: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          confirmed: true,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; targetCount?: number };
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Send failed.");
        return;
      }
      toast.success(`Announcement delivered to ${json.targetCount ?? 0} recipient(s)`);
      setTitle("");
      setMessage("");
      setTargetId("");
      setConfirmOpen(false);
      await load();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
          <Bell className="h-6 w-6 text-[#a78bfa]" />
          <span className="text-gradient">Notification Center</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Send targeted in-app, Google SMTP email, or AfroMessage SMS announcements with duplicate-send safeguards.
        </p>
      </div>

      <Card className="gradient-border max-w-2xl">
        <CardHeader>
          <CardTitle className="text-sm">Compose Announcement</CardTitle>
          <CardDescription className="text-xs">Explicit confirmation is required before bulk delivery.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Channel</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v as typeof channel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="in_app">In-App Notification</SelectItem>
                  <SelectItem value="email">Email (Google SMTP)</SelectItem>
                  <SelectItem value="sms">SMS (AfroMessage, opted-in)</SelectItem>
                  <SelectItem value="multi">Multi-channel</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Target Audience</Label>
              <Select value={targetScope} onValueChange={(v) => setTargetScope(v as typeof targetScope)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Active Users</SelectItem>
                  <SelectItem value="user">Specific User ID</SelectItem>
                  <SelectItem value="group">Role Group (e.g. ADMIN)</SelectItem>
                  <SelectItem value="challenge">Challenge Participants</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {targetScope !== "all" && (
            <div className="space-y-1.5">
              <Label>Target Identifier</Label>
              <Input
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder={
                  targetScope === "user"
                    ? "User UUID"
                    : targetScope === "group"
                      ? "USER | SUPPORT | ADMIN | SUPER_ADMIN"
                      : "Challenge template ID"
                }
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New Year Challenge Live!" />
          </div>
          <div className="space-y-1.5">
            <Label>Message</Label>
            <Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>

          <Button
            type="button"
            disabled={!title.trim() || !message.trim() || sending}
            onClick={() => setConfirmOpen(true)}
          >
            <Send className="h-4 w-4" />
            Review &amp; Send
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm">Delivery History</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {history.length === 0 ? (
            <p className="text-xs text-[var(--text-tertiary)] py-6 text-center">No announcements sent yet.</p>
          ) : (
            history.map((h) => (
              <div key={h.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{h.title}</span>
                  <div className="flex gap-1.5">
                    <Badge variant="outline" className="text-[10px]">{h.channel}</Badge>
                    <Badge variant="outline" className="text-[10px]">{h.status}</Badge>
                  </div>
                </div>
                <p className="text-[var(--text-secondary)]">{h.message}</p>
                <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                  Target: {h.target_scope} ({h.target_count}) · {new Date(h.created_at).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Bulk Notification</AlertDialogTitle>
            <AlertDialogDescription>
              Send &ldquo;{title}&rdquo; via <strong>{channel}</strong> to <strong>{targetScope}</strong>? Duplicate sends are blocked automatically.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleSend()}>
              {sending ? "Sending..." : "Confirm & Send"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
