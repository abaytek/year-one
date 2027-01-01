"use client";

import * as React from "react";
import Link from "next/link";
import { Copy, Edit, Flame, Plus, Star, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface TemplateRow {
  id: string;
  name: string;
  description: string;
  durationDays: number;
  category: string;
  difficulty: string;
  status: "draft" | "published";
  featured: boolean;
  popular: boolean;
  requirementsCount: number;
  updatedAt: string;
}

export default function AdminChallengesPage() {
  const [templates, setTemplates] = React.useState<TemplateRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/challenges");
    const json = (await res.json()) as { ok?: boolean; templates?: TemplateRow[] };
    if (json.ok) setTemplates(json.templates ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/challenges");
        const json = (await res.json()) as { ok?: boolean; templates?: TemplateRow[] };
        if (!cancelled && json.ok) setTemplates(json.templates ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const act = async (id: string, body: Record<string, unknown>, msg: string) => {
    const res = await fetch(`/api/admin/challenges/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) return toast.error(json.error || "Action failed.");
    toast.success(msg);
    await load();
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/admin/challenges/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Template deleted (existing user challenges untouched)");
      await load();
    } else toast.error("Failed to delete.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <Flame className="h-6 w-6 text-amber-400" />
            <span className="text-gradient">Challenge Management</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Create, publish, feature, and duplicate templates. Active user challenge instances remain preserved when templates change.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/admin/challenges/create">
            <Plus className="h-4 w-4" />
            Create Challenge
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
              <tr>
                <th className="py-3 px-4">Challenge</th>
                <th className="py-3 px-3">Duration</th>
                <th className="py-3 px-3">Category / Level</th>
                <th className="py-3 px-3">Reqs</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading && templates.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-[var(--text-tertiary)]">Loading templates...</td></tr>
              ) : templates.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-[var(--text-tertiary)]">No custom/admin templates yet. Click Create Challenge to add one.</td></tr>
              ) : (
                templates.map((t) => (
                  <tr key={t.id} className="hover:bg-[var(--bg-elevated)]/30">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{t.name}</span>
                        {t.featured && <Badge variant="outline" className="text-[9px] border-amber-400/40 text-amber-300">Featured</Badge>}
                      </div>
                      <p className="text-[11px] text-[var(--text-tertiary)] line-clamp-1">{t.description}</p>
                    </td>
                    <td className="py-3 px-3 font-mono">{t.durationDays}d</td>
                    <td className="py-3 px-3 capitalize text-[var(--text-secondary)]">{t.category} · {t.difficulty}</td>
                    <td className="py-3 px-3 font-mono">{t.requirementsCount}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant="outline"
                        className={
                          t.status === "published"
                            ? "text-[10px] bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/35"
                            : "text-[10px] bg-zinc-500/15 text-zinc-300 border-zinc-500/30"
                        }
                      >
                        {t.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => void act(t.id, { featured: !t.featured }, t.featured ? "Unfeatured" : "Featured")}
                          title="Toggle featured"
                        >
                          <Star className={t.featured ? "h-3.5 w-3.5 text-amber-400 fill-amber-400" : "h-3.5 w-3.5"} />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => void act(t.id, { action: t.status === "published" ? "unpublish" : "publish" }, t.status === "published" ? "Moved to draft" : "Published")}
                        >
                          {t.status === "published" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => void act(t.id, { action: "duplicate" }, "Duplicated as draft")} title="Duplicate">
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button asChild size="sm" variant="ghost" className="h-7 px-2" title="Edit">
                          <Link href={`/admin/challenges/${t.id}`}>
                            <Edit className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-red-400" onClick={() => void remove(t.id)} title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
