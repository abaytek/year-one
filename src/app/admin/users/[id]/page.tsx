"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { ROLE_META, type AppRole } from "@/lib/admin/rbac";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { cn, formatDisplayDate } from "@/lib/utils";
import { toast } from "sonner";

interface DetailPayload {
  user: {
    uid: string;
    email: string;
    displayName: string;
    username: string | null;
    role: AppRole;
    accountStatus: "active" | "suspended";
    suspendedReason: string | null;
    emailVerified: boolean;
    createdAt: string;
    lastLoginAt: string;
  };
  activity: {
    habitsTotal: number;
    habitCheckinsCompleted: number;
    tasksTotal: number;
    tasksCompleted: number;
  };
  challenges: Array<{
    id: string;
    name: string;
    status: string;
    durationDays: number;
    startDate: string;
    estimatedEndDate: string;
  }>;
  achievements: Array<{
    id: string;
    name: string;
    category: string;
    rarity: string;
    isPublic: boolean;
    unlockedAt: string;
  }>;
}

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = React.useState<DetailPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [reason, setReason] = React.useState("");
  const [selectedRole, setSelectedRole] = React.useState<AppRole>("USER");
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [working, setWorking] = React.useState(false);

  const load = React.useCallback(async () => {
    const res = await fetch(`/api/admin/users/${id}`);
    const json = (await res.json()) as DetailPayload & { ok?: boolean };
    if (json.ok) {
      setData(json);
      setSelectedRole(json.user.role);
    }
    setLoading(false);
  }, [id]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/admin/users/${id}`);
        const json = (await res.json()) as DetailPayload & { ok?: boolean };
        if (!cancelled && json.ok) {
          setData(json);
          setSelectedRole(json.user.role);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const callPatch = async (payload: Record<string, unknown>, okMsg: string) => {
    setWorking(true);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Action not permitted.");
        return;
      }
      toast.success(okMsg);
      await load();
    } finally {
      setWorking(false);
    }
  };

  const handleDelete = async () => {
    setWorking(true);
    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Deletion not permitted.");
        return;
      }
      toast.success("Account deleted permanently");
      router.replace("/admin/users");
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return <p className="text-xs text-[var(--text-tertiary)]">Loading user profile...</p>;
  }
  if (!data) {
    return (
      <div className="space-y-3">
        <p className="text-sm">User not found.</p>
        <Button asChild size="sm" variant="secondary">
          <Link href="/admin/users">Back to Users</Link>
        </Button>
      </div>
    );
  }

  const u = data.user;
  const rm = ROLE_META[u.role] ?? ROLE_META.USER;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/admin/users" className="inline-flex items-center gap-1 text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
            <ArrowLeft className="h-3.5 w-3.5" />
            All Users
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold">{u.displayName || u.email}</h1>
            <Badge variant="outline" className={cn("text-[10px]", rm.badgeClass)}>
              {rm.label}
            </Badge>
            <Badge
              variant="outline"
              className={
                u.accountStatus === "active"
                  ? "text-[10px] bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/35"
                  : "text-[10px] bg-red-500/15 text-red-400 border-red-500/35"
              }
            >
              {u.accountStatus}
            </Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)] font-mono">{u.email}</p>
        </div>
      </div>

      <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[11px] text-[var(--text-secondary)] flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-[var(--success)] shrink-0" />
        Privacy protected: private journal entries, notes, and personal reflections are excluded from admin views.
      </p>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="challenges">Challenges ({data.challenges.length})</TabsTrigger>
          <TabsTrigger value="achievements">Achievements ({data.achievements.length})</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Profile Summary</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-[var(--text-tertiary)]">User ID</span><span className="font-mono">{u.uid}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-tertiary)]">Username</span><span className="font-mono">{u.username ? `@${u.username}` : "—"}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-tertiary)]">Email Verified</span><span>{u.emailVerified ? "Yes" : "No"}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-tertiary)]">Registered</span><span className="font-mono">{formatDisplayDate(u.createdAt.slice(0, 10))}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-tertiary)]">Last Login</span><span className="font-mono">{u.lastLoginAt ? formatDisplayDate(u.lastLoginAt.slice(0, 10)) : "—"}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Quick Activity</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 font-mono">
                <div className="rounded-xl bg-[var(--bg-secondary)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">TASKS</p><p className="text-lg font-semibold">{data.activity.tasksCompleted}/{data.activity.tasksTotal}</p></div>
                <div className="rounded-xl bg-[var(--bg-secondary)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">HABITS</p><p className="text-lg font-semibold">{data.activity.habitsTotal}</p></div>
                <div className="rounded-xl bg-[var(--bg-secondary)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">CHECK-INS</p><p className="text-lg font-semibold">{data.activity.habitCheckinsCompleted}</p></div>
                <div className="rounded-xl bg-[var(--bg-secondary)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">BADGES</p><p className="text-lg font-semibold">{data.achievements.length}</p></div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Aggregated Activity Counts</CardTitle>
              <CardDescription className="text-xs">Totals only — no private task or habit titles exposed.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">HABITS CREATED</p><p className="text-xl font-semibold mt-1">{data.activity.habitsTotal}</p></div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">HABIT CHECK-INS</p><p className="text-xl font-semibold mt-1">{data.activity.habitCheckinsCompleted}</p></div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">TASKS TOTAL</p><p className="text-xl font-semibold mt-1">{data.activity.tasksTotal}</p></div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3"><p className="text-[10px] text-[var(--text-tertiary)]">TASKS COMPLETED</p><p className="text-xl font-semibold mt-1">{data.activity.tasksCompleted}</p></div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="challenges">
          <Card>
            <CardContent className="p-4 space-y-2.5">
              {data.challenges.length === 0 ? (
                <p className="text-xs text-[var(--text-tertiary)] py-6 text-center">No challenges joined.</p>
              ) : (
                data.challenges.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs">
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-[11px] font-mono text-[var(--text-tertiary)]">
                        {c.durationDays}d · {c.startDate} → {c.estimatedEndDate}
                      </p>
                    </div>
                    <Badge variant="outline" className="capitalize text-[10px]">{c.status}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="achievements">
          <Card>
            <CardContent className="p-4 space-y-2.5">
              {data.achievements.length === 0 ? (
                <p className="text-xs text-[var(--text-tertiary)] py-6 text-center">No achievements unlocked yet.</p>
              ) : (
                data.achievements.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-xs">
                    <div>
                      <p className="font-medium">{a.name}</p>
                      <p className="text-[11px] text-[var(--text-tertiary)] capitalize">{a.category} · {a.rarity}</p>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-tertiary)]">
                      {formatDisplayDate(a.unlockedAt.slice(0, 10))}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Role &amp; Account Controls</CardTitle>
              <CardDescription className="text-xs">
                Server enforces permissions strictly (only SUPER_ADMIN can change roles or delete accounts).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Role</label>
                  <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as AppRole)}>
                    <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USER">User</SelectItem>
                      <SelectItem value="SUPPORT">Support</SelectItem>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  size="sm"
                  disabled={working || selectedRole === u.role}
                  onClick={() => void callPatch({ action: "change_role", role: selectedRole }, "Role updated")}
                >
                  Save Role
                </Button>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
                {u.accountStatus === "active" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      placeholder="Suspension reason (optional)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="max-w-sm"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={working}
                      onClick={() => void callPatch({ action: "suspend", reason }, "Account suspended")}
                    >
                      <UserX className="h-3.5 w-3.5 text-amber-400" />
                      Suspend Account
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3">
                    <p className="text-xs text-red-400 flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4" />
                      Suspended: {u.suspendedReason || "No reason recorded"}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={working}
                      onClick={() => void callPatch({ action: "restore" }, "Account restored")}
                    >
                      <UserCheck className="h-3.5 w-3.5 text-[var(--success)]" />
                      Restore Account
                    </Button>
                  </div>
                )}
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Account Permanently
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {u.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the Supabase Auth user and cascades all owned workspace records. This action is logged and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-500 text-white"
              onClick={() => void handleDelete()}
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
