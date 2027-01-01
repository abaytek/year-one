"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

interface ReqDraft {
  id: string;
  title: string;
  type: "checkbox" | "numeric" | "duration" | "quantity" | "text" | "photo" | "note";
  target?: number;
  unit?: string;
  required: boolean;
}

export default function AdminCreateChallengePage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [durationDays, setDurationDays] = React.useState(30);
  const [category, setCategory] = React.useState("discipline");
  const [difficulty, setDifficulty] = React.useState("intermediate");
  const [missedDayPolicy, setMissedDayPolicy] = React.useState("continue");
  const [coverImageUrl, setCoverImageUrl] = React.useState("");
  const [featured, setFeatured] = React.useState(false);
  const [popular, setPopular] = React.useState(false);
  const [allowRestDays, setAllowRestDays] = React.useState(false);
  const [rulesText, setRulesText] = React.useState("");
  const [reqs, setReqs] = React.useState<ReqDraft[]>([
    { id: "req_1", title: "Complete daily core task", type: "checkbox", required: true },
  ]);
  const [saving, setSaving] = React.useState(false);

  const addReq = () =>
    setReqs((p) => [
      ...p,
      { id: `req_${Date.now()}`, title: "", type: "checkbox", required: true },
    ]);

  const submit = async (status: "draft" | "published") => {
    setSaving(true);
    try {
      const cleanedReqs = reqs.filter((r) => r.title.trim().length > 0);
      const res = await fetch("/api/admin/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          durationDays: Number(durationDays),
          category,
          difficulty,
          missedDayPolicy,
          coverImageUrl: coverImageUrl || null,
          featured,
          popular,
          allowRestDays,
          status,
          rules: rulesText.split("\n").map((s) => s.trim()).filter(Boolean),
          requirements: cleanedReqs,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Could not save challenge.");
        return;
      }
      toast.success(status === "published" ? "Challenge published!" : "Saved as draft!");
      router.push("/admin/challenges");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link href="/admin/challenges" className="inline-flex items-center gap-1 text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Challenges
        </Link>
        <h1 className="text-2xl font-semibold mt-1">Create Challenge Template</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Core Details</CardTitle>
          <CardDescription className="text-xs">Validated server-side before publishing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Challenge Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="30-Day Deep Work Sprint" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Description</Label>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Duration (Days)</Label>
              <Input type="number" min={1} max={366} value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["fitness", "productivity", "discipline", "learning", "mindfulness", "custom"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Difficulty</Label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["beginner", "intermediate", "advanced", "extreme"].map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Missed-Day Policy</Label>
              <Select value={missedDayPolicy} onValueChange={setMissedDayPolicy}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="restart_day_1">Restart Day 1</SelectItem>
                  <SelectItem value="continue">Continue without restart</SelectItem>
                  <SelectItem value="pause">Pause</SelectItem>
                  <SelectItem value="limited_misses">Limited missed days</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Cover Image URL (optional)</Label>
              <Input value={coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} placeholder="https://..." />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Rules (one per line)</Label>
              <Textarea rows={3} value={rulesText} onChange={(e) => setRulesText(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
              <span>Featured</span>
              <Switch checked={featured} onCheckedChange={setFeatured} />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
              <span>Popular</span>
              <Switch checked={popular} onCheckedChange={setPopular} />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
              <span>Allow Rest Days</span>
              <Switch checked={allowRestDays} onCheckedChange={setAllowRestDays} />
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Daily Requirements</CardTitle>
            <CardDescription className="text-xs">At least one requirement is needed to publish.</CardDescription>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addReq}>
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {reqs.map((r, idx) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2.5">
              <Input
                className="flex-1 min-w-[180px]"
                placeholder="Requirement title"
                value={r.title}
                onChange={(e) =>
                  setReqs((p) => p.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                }
              />
              <Select
                value={r.type}
                onValueChange={(v) =>
                  setReqs((p) =>
                    p.map((x, i) => (i === idx ? { ...x, type: v as ReqDraft["type"] } : x))
                  )
                }
              >
                <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["checkbox", "numeric", "duration", "quantity", "text", "photo", "note"].map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="text-red-400"
                onClick={() => setReqs((p) => p.filter((_, i) => i !== idx))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" disabled={saving} onClick={() => void submit("draft")}>
          Save as Draft
        </Button>
        <Button type="button" disabled={saving} onClick={() => void submit("published")}>
          Publish Challenge
        </Button>
      </div>
    </div>
  );
}
