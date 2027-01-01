"use client";

import * as React from "react";
import { Plus, Star, Trophy } from "lucide-react";
import { RARITY_META, type AchievementRarity } from "@/lib/achievements/definitions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface AchAdminRow {
  id: string;
  name: string;
  description: string;
  category: string;
  rarity: AchievementRarity;
  theme: string;
  conditionSummary: string;
  targetValue: number;
  enabled: boolean;
  featured: boolean;
  unlockCount: number;
}

export default function AdminAchievementsPage() {
  const [rows, setRows] = React.useState<AchAdminRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [id, setId] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState("consistency");
  const [rarity, setRarity] = React.useState<AchievementRarity>("rare");
  const [targetValue, setTargetValue] = React.useState(10);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/achievements");
    const json = (await res.json()) as { ok?: boolean; achievements?: AchAdminRow[] };
    if (json.ok) setRows(json.achievements ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/achievements");
        const json = (await res.json()) as { ok?: boolean; achievements?: AchAdminRow[] };
        if (!cancelled && json.ok) setRows(json.achievements ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const patch = async (achId: string, body: Record<string, unknown>) => {
    const res = await fetch(`/api/admin/achievements/${achId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return toast.error("Failed updating achievement.");
    toast.success("Updated (existing unlocks preserved)");
    await load();
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        name,
        description,
        category,
        rarity,
        targetValue: Number(targetValue),
        conditionSummary: `Reach ${targetValue}`,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) return toast.error(json.error || "Could not create.");
    toast.success("Achievement created");
    setOpen(false);
    setId("");
    setName("");
    setDescription("");
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <Trophy className="h-6 w-6 text-amber-400" />
            <span className="text-gradient">Achievements</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Manage catalog definitions and inspect unlock counts. Editing never revokes historical badges.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          New Achievement
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
              <tr>
                <th className="py-3 px-4">Achievement</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Rarity</th>
                <th className="py-3 px-3">Unlocks</th>
                <th className="py-3 px-3">Featured</th>
                <th className="py-3 px-4 text-right">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading && rows.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-[var(--text-tertiary)]">Loading...</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium">{r.name}</p>
                      <p className="text-[11px] text-[var(--text-tertiary)] line-clamp-1">{r.description}</p>
                    </td>
                    <td className="py-3 px-3 capitalize text-[var(--text-secondary)]">{r.category}</td>
                    <td className="py-3 px-3">
                      <Badge variant="outline" className={cn("text-[10px]", RARITY_META[r.rarity]?.badgeClass)}>
                        {RARITY_META[r.rarity]?.label ?? r.rarity}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold">{r.unlockCount}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => void patch(r.id, { featured: !r.featured })}
                        className="cursor-pointer"
                        aria-label="Toggle featured"
                      >
                        <Star className={r.featured ? "h-4 w-4 text-amber-400 fill-amber-400" : "h-4 w-4 text-[var(--text-tertiary)]"} />
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Switch checked={r.enabled} onCheckedChange={(v) => void patch(r.id, { enabled: v })} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Achievement Definition</DialogTitle>
            <DialogDescription>Unique lowercase ID prevents duplicate unlocks.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void create(e)} className="space-y-3">
            <div className="space-y-1"><Label>ID (snake_case)</Label><Input value={id} onChange={(e) => setId(e.target.value.toLowerCase())} placeholder="custom_milestone_10" required /></div>
            <div className="space-y-1"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div className="space-y-1"><Label>Description</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} required /></div>
            <div className="grid grid-cols-3 gap-2">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["challenges", "habits", "consistency", "productivity", "learning"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={rarity} onValueChange={(v) => setRarity(v as AchievementRarity)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["common", "rare", "epic", "legendary"].map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input type="number" min={1} value={targetValue} onChange={(e) => setTargetValue(Number(e.target.value))} />
            </div>
            <Button type="submit" className="w-full">Create Achievement</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
