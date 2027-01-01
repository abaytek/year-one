"use client";

import * as React from "react";
import { ScrollText, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AuditRow {
  id: string;
  actor_email: string;
  actor_role: string;
  action: string;
  target_entity: string;
  target_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditRow[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/admin/audit-logs?page=${page}&q=${encodeURIComponent(q)}`);
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          logs?: AuditRow[];
          total?: number;
        };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setError(json.error || "Forbidden or unavailable.");
          return;
        }
        setLogs(json.logs ?? []);
        setTotal(json.total ?? 0);
        setError("");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page, q]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
          <ScrollText className="h-6 w-6 text-amber-400" />
          <span className="text-gradient">Audit Logs</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Immutable administrative action history ({total} events). Super Admin access only.
        </p>
      </div>

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
        <Input placeholder="Filter by actor, action, or target..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" />
      </div>

      {error && (
        <Card className="border-red-500/30">
          <CardContent className="py-6 text-xs text-red-400">{error}</CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-3">Actor</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Target</th>
                <th className="py-3 px-4">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading && logs.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-[var(--text-tertiary)]">Loading audit logs...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-[var(--text-tertiary)]">No audit events recorded yet.</td></tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[var(--text-tertiary)] whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium">{l.actor_email}</p>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)]">{l.actor_role}</p>
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge variant="outline" className="font-mono text-[10px]">{l.action}</Badge>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--text-secondary)]">
                      {l.target_entity}{l.target_id ? `:${l.target_id.slice(0, 12)}` : ""}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-[var(--text-tertiary)] max-w-[260px] truncate">
                      {JSON.stringify(l.metadata)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
        <Button size="sm" variant="secondary" disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
      </div>
    </div>
  );
}
