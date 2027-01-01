"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Save,
  Trash2,
  Search,
  Calendar,
  Plus,
  PenLine,
  FileDown,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  deleteJournalEntry,
  saveJournalEntry,
} from "@/lib/services/journal.service";
import type { JournalEntry, JournalMood } from "@/lib/types";
import { cn, formatDisplayDate, formatShortDate, generateId } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  JournalExportDialog,
  JournalReader,
} from "@/components/journal/journal-reader";
import { toast } from "sonner";

const MOODS: Array<{ value: JournalMood; label: string }> = [
  { value: "great", label: "Great" },
  { value: "good", label: "Good" },
  { value: "neutral", label: "Neutral" },
  { value: "low", label: "Low" },
  { value: "rough", label: "Rough" },
];

export default function JournalPage() {
  const { user, profile } = useAuth();
  const { journalEntries, goals, settings, todayKey, refreshJournal } = useData();

  const [mode, setMode] = React.useState<"write" | "read">("write");
  const [exportOpen, setExportOpen] = React.useState(false);

  const [editingId, setEditingId] = React.useState<string>(todayKey);
  const [date, setDate] = React.useState(todayKey);
  const [title, setTitle] = React.useState("");
  const [goalId, setGoalId] = React.useState("none");
  const [freeWriting, setFreeWriting] = React.useState("");
  const [achievements, setAchievements] = React.useState("");
  const [lessonsLearned, setLessonsLearned] = React.useState("");
  const [tomorrowPriorities, setTomorrowPriorities] = React.useState("");
  const [mood, setMood] = React.useState<JournalMood | "">("good");
  const [search, setSearch] = React.useState("");
  const [moodFilter, setMoodFilter] = React.useState("all");
  const [goalFilter, setGoalFilter] = React.useState("all");
  const [saving, setSaving] = React.useState(false);

  const goalMap = React.useMemo(
    () => new Map(goals.map((g) => [g.id, g])),
    [goals]
  );

  const loadEntry = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setTitle(entry.title || "");
    setGoalId(entry.goalId || "none");
    setFreeWriting(entry.freeWriting);
    setAchievements(entry.achievements);
    setLessonsLearned(entry.lessonsLearned);
    setTomorrowPriorities(entry.tomorrowPriorities);
    setMood(entry.mood || "");
  };

  const startNewReflection = (targetDate: string = todayKey, isGoalReflection = false) => {
    const id = isGoalReflection ? generateId("jrn") : targetDate;
    const existing = !isGoalReflection
      ? journalEntries.find((j) => j.id === targetDate)
      : undefined;
    if (existing) {
      loadEntry(existing);
      setMode("write");
      return;
    }
    setEditingId(id);
    setDate(targetDate);
    setTitle("");
    setGoalId("none");
    setFreeWriting("");
    setAchievements("");
    setLessonsLearned("");
    setTomorrowPriorities("");
    setMood("good");
    setMode("write");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const existing = journalEntries.find((j) => j.id === editingId);
      await saveJournalEntry(user.uid, {
        id: editingId,
        date,
        title,
        goalId: goalId === "none" ? "" : goalId,
        freeWriting,
        achievements,
        lessonsLearned,
        tomorrowPriorities,
        mood: mood || undefined,
        tags: existing?.tags ?? [],
        createdAt: existing?.createdAt,
      });
      await refreshJournal();
      toast.success("Page saved");
    } catch {
      toast.error("Failed to save entry.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return journalEntries.filter((j) => {
      if (moodFilter !== "all" && j.mood !== moodFilter) return false;
      if (goalFilter !== "all" && j.goalId !== goalFilter) return false;
      if (!q) return true;
      return [
        j.date,
        j.title,
        j.freeWriting,
        j.achievements,
        j.lessonsLearned,
        j.tomorrowPriorities,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [journalEntries, search, moodFilter, goalFilter]);

  // Live draft representation so Read mode & single-page PDF export always show latest unsaved edits
  const activeEntry = React.useMemo<JournalEntry>(() => {
    const existing = journalEntries.find((j) => j.id === editingId);
    return {
      id: editingId,
      date,
      title,
      goalId: goalId === "none" ? "" : goalId,
      freeWriting,
      achievements,
      lessonsLearned,
      tomorrowPriorities,
      mood: mood || undefined,
      tags: existing?.tags ?? [],
      createdAt: existing?.createdAt ?? "",
      updatedAt: existing?.updatedAt ?? "",
    };
  }, [
    achievements,
    date,
    editingId,
    freeWriting,
    goalId,
    journalEntries,
    lessonsLearned,
    mood,
    title,
    tomorrowPriorities,
  ]);

  // Chronological order for book-style prev/next flipping
  const orderedEntries = React.useMemo(
    () => [...filtered].sort((a, b) => a.date.localeCompare(b.date)),
    [filtered]
  );
  const currentIdx = orderedEntries.findIndex((e) => e.id === editingId);
  const prevEntry = currentIdx > 0 ? orderedEntries[currentIdx - 1] : undefined;
  const nextEntry =
    currentIdx >= 0 && currentIdx < orderedEntries.length - 1
      ? orderedEntries[currentIdx + 1]
      : undefined;

  const wordCount = React.useMemo(() => {
    const text = [title, freeWriting, achievements, lessonsLearned, tomorrowPriorities]
      .join(" ")
      .trim();
    if (!text) return 0;
    return text.split(/\s+/).length;
  }, [title, freeWriting, achievements, lessonsLearned, tomorrowPriorities]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5 sm:space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <BookOpen className="h-6 w-6 text-[#8B5CF6]" />
            <span className="text-gradient">Journal</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {mode === "read"
              ? "Read your entries calmly like a printed book, or export a crisp PDF."
              : "Write directly on your daily notebook sheet — calm, distraction-free, and saved privately."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Write / Read Mode Switcher */}
          <div
            role="group"
            aria-label="Journal mode"
            className="inline-flex h-9 items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setMode("write")}
              aria-pressed={mode === "write"}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer",
                mode === "write"
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              )}
            >
              <PenLine className="h-3.5 w-3.5" />
              Write
            </button>
            <button
              type="button"
              onClick={() => setMode("read")}
              aria-pressed={mode === "read"}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer",
                mode === "read"
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              )}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Read
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-[10px]"
            onClick={() => setExportOpen(true)}
          >
            <FileDown className="h-3.5 w-3.5" />
            Export PDF
          </Button>

          <Button
            variant="secondary"
            size="sm"
            className="h-9 rounded-[10px]"
            onClick={() => startNewReflection(todayKey, true)}
          >
            <Plus className="h-3.5 w-3.5" />
            New Page
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-9 rounded-[10px]"
            onClick={() => startNewReflection(todayKey, false)}
          >
            Today
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div className="lg:col-span-8">
          {mode === "read" ? (
            <JournalReader
              entry={activeEntry}
              goal={activeEntry.goalId ? goalMap.get(activeEntry.goalId) : undefined}
              onEdit={() => setMode("write")}
              onExportPdf={() => setExportOpen(true)}
              onPrev={prevEntry ? () => loadEntry(prevEntry) : undefined}
              onNext={nextEntry ? () => loadEntry(nextEntry) : undefined}
              prevLabel={
                prevEntry
                  ? prevEntry.title?.trim() || formatShortDate(prevEntry.date)
                  : undefined
              }
              nextLabel={
                nextEntry
                  ? nextEntry.title?.trim() || formatShortDate(nextEntry.date)
                  : undefined
              }
              indexLabel={
                currentIdx >= 0
                  ? `Page ${currentIdx + 1} of ${orderedEntries.length}`
                  : undefined
              }
            />
          ) : (
            /* Realistic Lined Notebook Paper Sheet */
            <form
              onSubmit={handleSave}
              className="journal-paper rounded-2xl overflow-hidden"
            >
              {/* Binding punch holes (hidden on ultra-narrow screens for extra room) */}
              <div
                className="pointer-events-none absolute left-2 sm:left-3.5 top-0 bottom-0 flex flex-col justify-evenly"
                aria-hidden="true"
              >
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 rounded-full bg-[var(--bg-primary)] opacity-80 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]"
                  />
                ))}
              </div>

              {/* Notebook Header */}
              <div className="pl-10 sm:pl-16 pr-4 sm:pr-8 pt-5 sm:pt-6 pb-4 border-b journal-margin-line flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-55">
                      Daily Entry · {wordCount} {wordCount === 1 ? "word" : "words"}
                    </p>
                    <p className="text-base sm:text-lg font-medium tracking-tight font-serif">
                      {formatDisplayDate(date)}
                    </p>
                  </div>

                  <div className="w-full sm:w-[175px]">
                    <DatePicker
                      value={date}
                      onChange={setDate}
                      todayKey={todayKey}
                      dateFormat={settings.dateFormat}
                      weekStartDay={settings.weekStartDay}
                      size="sm"
                      align="end"
                      label="Journal entry date"
                      className="bg-transparent border-current/15 hover:border-current/30"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[120px] sm:flex-none sm:w-32">
                    <Select
                      value={mood || "none"}
                      onValueChange={(v) => setMood(v === "none" ? "" : (v as JournalMood))}
                    >
                      <SelectTrigger className="h-8 text-xs bg-transparent border-current/15">
                        <SelectValue placeholder="Mood" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Mood: Any</SelectItem>
                        {MOODS.map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex-1 min-w-[140px] sm:flex-none sm:w-44">
                    <Select value={goalId} onValueChange={setGoalId}>
                      <SelectTrigger className="h-8 text-xs bg-transparent border-current/15">
                        <SelectValue placeholder="Link Goal" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">General page</SelectItem>
                        {goals.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Ruled Writing Area */}
              <div className="pl-10 sm:pl-16 pr-4 sm:pr-8 py-5 space-y-6">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title of this page..."
                  aria-label="Entry title"
                  className="w-full bg-transparent border-b journal-margin-line pb-2 text-lg sm:text-xl font-serif font-medium placeholder:opacity-35 focus:outline-none focus:border-[#8B5CF6]/70 transition-colors"
                />

                <div className="space-y-1">
                  <label
                    htmlFor="j-free"
                    className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-55 block"
                  >
                    Notes &amp; Thoughts
                  </label>
                  <textarea
                    id="j-free"
                    rows={7}
                    value={freeWriting}
                    onChange={(e) => setFreeWriting(e.target.value)}
                    placeholder="Start writing..."
                    className="journal-ruled-area font-serif min-h-[224px]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="j-ach"
                    className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#629543] block"
                  >
                    Achievements &amp; Wins
                  </label>
                  <textarea
                    id="j-ach"
                    rows={3}
                    value={achievements}
                    onChange={(e) => setAchievements(e.target.value)}
                    placeholder="What went well today..."
                    className="journal-ruled-area font-serif min-h-[96px]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="j-les"
                    className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#a78bfa] block"
                  >
                    Lessons Learned
                  </label>
                  <textarea
                    id="j-les"
                    rows={3}
                    value={lessonsLearned}
                    onChange={(e) => setLessonsLearned(e.target.value)}
                    placeholder="What did today teach you..."
                    className="journal-ruled-area font-serif min-h-[96px]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="j-tom"
                    className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-65 block"
                  >
                    Tomorrow&apos;s Priorities
                  </label>
                  <textarea
                    id="j-tom"
                    rows={3}
                    value={tomorrowPriorities}
                    onChange={(e) => setTomorrowPriorities(e.target.value)}
                    placeholder="What matters most tomorrow..."
                    className="journal-ruled-area font-serif min-h-[96px]"
                  />
                </div>

                <div className="pt-4 border-t journal-margin-line flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] font-mono opacity-50">
                    {editingId === todayKey ? "Today's sheet" : `Page ${date}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setMode("read")}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Preview
                    </Button>
                    <Button type="submit" variant="success" disabled={saving}>
                      <Save className="h-3.5 w-3.5" />
                      {saving ? "Saving..." : "Save Page"}
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Notebook Index / Archive */}
        <Card className="lg:col-span-4 lg:sticky lg:top-24">
          <CardHeader className="space-y-3">
            <div>
              <CardTitle>Pages ({journalEntries.length})</CardTitle>
              <CardDescription>
                {mode === "read"
                  ? "Select any page to flip to it in reading view."
                  : "Browse, search, and reopen past entries."}
              </CardDescription>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-[var(--text-tertiary)]" />
              <Input
                placeholder="Search pages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={moodFilter} onValueChange={setMoodFilter}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All moods</SelectItem>
                  {MOODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={goalFilter} onValueChange={setGoalFilter}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All goals</SelectItem>
                  {goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>

          <CardContent className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-[var(--text-tertiary)] py-8 text-center border border-dashed border-[var(--border-subtle)] rounded-xl bg-[var(--bg-secondary)]">
                No matching pages found.
              </p>
            ) : (
              filtered.map((entry) => {
                const goal = entry.goalId ? goalMap.get(entry.goalId) : undefined;
                return (
                  <div
                    key={entry.id}
                    onClick={() => loadEntry(entry)}
                    className={cn(
                      "rounded-xl border p-3 space-y-1.5 cursor-pointer transition-colors",
                      editingId === entry.id
                        ? "border-[#8B5CF6] bg-[var(--accent-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-mono font-medium">
                        <Calendar className="h-3 w-3 text-[#8B5CF6]" />
                        {formatShortDate(entry.date)}
                      </span>
                      <div className="flex items-center gap-1">
                        {entry.mood && (
                          <Badge variant="secondary" className="capitalize">
                            {entry.mood}
                          </Badge>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            loadEntry(entry);
                            setMode("write");
                          }}
                          className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                          aria-label="Edit page"
                          title="Edit page"
                        >
                          <PenLine className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (!user) return;
                            await deleteJournalEntry(user.uid, entry.id);
                            await refreshJournal();
                            toast.success("Page deleted");
                          }}
                          className="text-[var(--text-tertiary)] hover:text-red-400 p-1 cursor-pointer"
                          aria-label="Delete page"
                          title="Delete page"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    {entry.title && (
                      <p className="text-xs font-semibold font-serif truncate">
                        {entry.title}
                      </p>
                    )}
                    {goal && (
                      <Badge variant="accent" className="text-[10px] py-0">
                        {goal.name}
                      </Badge>
                    )}
                    <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                      {entry.freeWriting ||
                        entry.achievements ||
                        entry.lessonsLearned ||
                        "Empty page"}
                    </p>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* PDF Export Dialog */}
      <JournalExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        currentEntry={activeEntry}
        filteredEntries={filtered}
        allEntries={journalEntries}
        goalMap={goalMap}
        authorName={profile?.displayName || undefined}
      />
    </motion.div>
  );
}
