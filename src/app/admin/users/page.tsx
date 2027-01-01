"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, Search, Users } from "lucide-react";
import { ROLE_META, type AppRole } from "@/lib/admin/rbac";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatDisplayDate } from "@/lib/utils";

interface UserRow {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  username: string | null;
  role: AppRole;
  accountStatus: "active" | "suspended";
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [role, setRole] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [sort, setSort] = React.useState("newest");
  const [loading, setLoading] = React.useState(true);
  const pageSize = 20;

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({
          q: debouncedQ,
          role,
          status,
          sort,
          page: String(page),
          pageSize: String(pageSize),
        });
        const res = await fetch(`/api/admin/users?${qs.toString()}`);
        const json = (await res.json()) as { ok?: boolean; users?: UserRow[]; total?: number };
        if (!cancelled && json.ok) {
          setUsers(json.users ?? []);
          setTotal(json.total ?? 0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedQ, role, status, sort, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
          <Users className="h-6 w-6 text-[#a78bfa]" />
          <span className="text-gradient">Users</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          {total.toLocaleString()} registered accounts. Private journals, notes, and reflections are never exposed.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search by name or email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={role} onValueChange={(v) => { setRole(v); setPage(1); }}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Role" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="SUPPORT">Support</SelectItem>
            <SelectItem value="USER">User</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Sort" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
            <SelectItem value="last_active">Last active</SelectItem>
            <SelectItem value="name">Name A–Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-3">Username</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Registered</th>
                <th className="py-3 px-3">Last Active</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--text-tertiary)]">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--text-tertiary)]">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const rm = ROLE_META[u.role] ?? ROLE_META.USER;
                  const initials = (u.displayName || u.email || "U").slice(0, 2).toUpperCase();
                  return (
                    <tr key={u.uid} className="hover:bg-[var(--bg-elevated)]/35 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-[linear-gradient(135deg,#1919B6,#4748CF,#8B5CF6)] text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)] truncate">
                              {u.displayName || "Unnamed"}
                            </p>
                            <p className="text-[11px] text-[var(--text-tertiary)] truncate">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--text-secondary)]">
                        {u.username ? `@${u.username}` : "—"}
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="outline" className={cn("text-[10px]", rm.badgeClass)}>
                          {rm.label}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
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
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--text-secondary)]">
                        {formatDisplayDate(String(u.createdAt).slice(0, 10))}
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--text-secondary)]">
                        {u.lastLoginAt ? formatDisplayDate(String(u.lastLoginAt).slice(0, 10)) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button asChild size="sm" variant="secondary" className="h-7 text-[11px]">
                          <Link href={`/admin/users/${u.uid}`}>
                            <Eye className="h-3 w-3" />
                            View
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span className="font-mono">
          Page {page} of {totalPages}
        </span>
        <div className="flex gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
