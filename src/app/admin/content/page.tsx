"use client";

import * as React from "react";
import { FileText, Plus, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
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
import { toast } from "sonner";

interface ContentRow {
  id: string;
  type: string;
  title: string;
  body: string;
  status: "draft" | "published";
  sort_order: number;
  updated_at: string;
}

const CONTENT_TYPES = ["announcement", "faq", "motivational", "onboarding", "help", "banner", "category"] as const;

export default function AdminContentPage() {
  const [items, setItems] = React.useState<ContentRow[]>([]);
  const [filterType, setFilterType] = React.useState("all");
  const [open, setOpen] = React.useState(false);
  const [type, setType] = React.useState("announcement");
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [status, setStatus] = React.useState<"draft" | "published">("draft");

  const load = React.useCallback(async () => {
    const res = await fetch(`/api/admin/content?type=${filterType}`);
    const json = (await res.json()) as { ok?: boolean; items?: ContentRow[] };
    if (json.ok) setItems(json.items ?? []);
  }, [filterType]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/admin/content?type=${filterType}`);
      const json = (await res.json()) as { ok?: boolean; items?: ContentRow[] };
      if (!cancelled && json.ok) setItems(json.items ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [filterType]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, title, body, status }),
    });
    if (!res.ok) return toast.error("Failed to create content.");
    toast.success("Content saved");
    setOpen(false);
    setTitle("");
    setBody("");
    await load();
  };

  const toggleStatus = async (item: ContentRow) => {
    const next = item.status === "published" ? "draft" : "published";
    const res = await fetch(`/api/admin/content/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      toast.success(next === "published" ? "Published" : "Moved to draft");
      await load();
    }
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/admin/content/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Deleted");
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <FileText className="h-6 w-6 text-[#a78bfa]" />
            <span className="text-gradient">Content CMS</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Manage announcements, FAQs, motivational copy, onboarding tips, help docs, banners, and categories.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Content
        </Button>
      </div>

      <Select value={filterType} onValueChange={setFilterType}>
        <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All types</SelectItem>
          {CONTENT_TYPES.map((t) => (
            <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-xs text-[var(--text-tertiary)]">No content entries yet.</CardContent></Card>
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px] capitalize">{item.type}</Badge>
                    <span className="text-sm font-medium">{item.title}</span>
                    <Badge variant="outline" className={item.status === "published" ? "text-[10px] bg-[var(--success-soft)] text-[var(--success)]" : "text-[10px]"}>
                      {item.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{item.body}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button size="sm" variant="secondary" className="h-7 text-[11px]" onClick={() => void toggleStatus(item)}>
                    {item.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-red-400" onClick={() => void remove(item.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Content Entry</DialogTitle></DialogHeader>
          <form onSubmit={(e) => void create(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONTENT_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={status} onValueChange={(v) => setStatus(v as "draft" | "published")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
            <div className="space-y-1"><Label>Body</Label><Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></div>
            <Button type="submit" className="w-full">Save Content</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
