"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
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

export default function AdminEditChallengePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [durationDays, setDurationDays] = React.useState(30);
  const [category, setCategory] = React.useState("discipline");
  const [difficulty, setDifficulty] = React.useState("intermediate");
  const [featured, setFeatured] = React.useState(false);
  const [popular, setPopular] = React.useState(false);
  const [coverImageUrl, setCoverImageUrl] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/admin/challenges/${id}`);
        const json = (await res.json()) as {
          ok?: boolean;
          template?: Record<string, unknown>;
        };
        if (!cancelled && json.ok && json.template) {
          const t = json.template;
          setName(String(t.name || ""));
          setDescription(String(t.description || ""));
          setDurationDays(Number(t.duration_days || 30));
          setCategory(String(t.category || "discipline"));
          setDifficulty(String(t.difficulty || "intermediate"));
          setFeatured(Boolean(t.featured));
          setPopular(Boolean(t.popular));
          setCoverImageUrl(String(t.cover_image_url || ""));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/challenges/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          name,
          description,
          durationDays: Number(durationDays),
          category,
          difficulty,
          featured,
          popular,
          coverImageUrl: coverImageUrl || null,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) return toast.error(json.error || "Update failed.");
      toast.success("Template updated (active user challenges unchanged)");
      router.push("/admin/challenges");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-xs text-[var(--text-tertiary)]">Loading template...</p>;

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6 max-w-2xl">
      <div>
        <Link href="/admin/challenges" className="inline-flex items-center gap-1 text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Challenges
        </Link>
        <h1 className="text-2xl font-semibold mt-1">Edit Challenge Template</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Template Fields</CardTitle>
          <CardDescription className="text-xs">
            Changes apply only to new participants; historical challenge records remain untouched.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
          </div>
          <div className="space-y-1.5">
            <Label>Cover Image URL</Label>
            <Input value={coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
              <span>Featured</span>
              <Switch checked={featured} onCheckedChange={setFeatured} />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
              <span>Popular</span>
              <Switch checked={popular} onCheckedChange={setPopular} />
            </label>
          </div>
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
