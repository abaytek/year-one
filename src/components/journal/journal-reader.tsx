"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Maximize2,
  Minimize2,
  Pencil,
  Printer,
  BookOpen,
} from "lucide-react";
import type { Goal, JournalEntry } from "@/lib/types";
import { cn, formatDisplayDate, formatShortDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PDF_THEMES,
  buildJournalPdfHtml,
  countEntryWords,
  downloadJournalHtml,
  estimateReadMinutes,
  exportJournalToPdf,
  type PdfScope,
  type PdfTheme,
} from "./journal-pdf";
import { toast } from "sonner";

type ReaderTone = "paper" | "sepia" | "night";
type ReaderSize = "sm" | "md" | "lg";

const READER_TONE_CLASSES: Record<ReaderTone, string> = {
  paper: "journal-reader-paper",
  sepia: "journal-reader-sepia",
  night: "journal-reader-night",
};

const READER_FONT_CLASSES: Record<ReaderSize, string> = {
  sm: "text-[14.5px] leading-[1.82]",
  md: "text-[16px] leading-[1.88]",
  lg: "text-[18px] leading-[1.92]",
};

interface JournalReaderProps {
  entry: JournalEntry;
  goal?: Goal;
  onEdit: () => void;
  onExportPdf: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  indexLabel?: string;
}

function renderParagraphBlocks(text: string, useDropCap: boolean) {
  const blocks = text.trim().split(/\n{2,}/);
  return blocks.map((block, idx) => (
    <p
      key={idx}
      className={cn(
        "whitespace-pre-wrap font-serif",
        useDropCap &&
          idx === 0 &&
          block.trim().length >= 100 &&
          "first-letter:float-left first-letter:text-5xl first-letter:leading-[0.82] first-letter:pr-2.5 first-letter:pt-1 first-letter:text-[#8B5CF6] first-letter:font-normal"
      )}
    >
      {block.trim()}
    </p>
  ));
}

export function JournalReader({
  entry,
  goal,
  onEdit,
  onExportPdf,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  indexLabel,
}: JournalReaderProps) {
  const [tone, setTone] = React.useState<ReaderTone>("paper");
  const [size, setSize] = React.useState<ReaderSize>("md");
  const [fullscreen, setFullscreen] = React.useState(false);

  const words = React.useMemo(() => countEntryWords(entry), [entry]);
  const readMins = estimateReadMinutes(words);

  // Close zen fullscreen on Escape
  React.useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const sections = [
    {
      id: "free",
      label: "Notes & Thoughts",
      text: entry.freeWriting,
      dotClass: "bg-current opacity-60",
      labelClass: "opacity-60",
      dropCap: true,
    },
    {
      id: "ach",
      label: "Achievements & Wins",
      text: entry.achievements,
      dotClass: "bg-[#629543]",
      labelClass: "text-[#629543]",
      dropCap: false,
    },
    {
      id: "les",
      label: "Lessons Learned",
      text: entry.lessonsLearned,
      dotClass: "bg-[#8B5CF6]",
      labelClass: "text-[#8B5CF6]",
      dropCap: false,
    },
    {
      id: "tom",
      label: "Tomorrow's Priorities",
      text: entry.tomorrowPriorities,
      dotClass: "bg-[#4748CF]",
      labelClass: "opacity-70",
      dropCap: false,
    },
  ].filter((s) => Boolean(s.text?.trim()));

  const sheet = (
    <motion.article
      key={entry.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "rounded-2xl border overflow-hidden transition-colors duration-200",
        READER_TONE_CLASSES[tone],
        fullscreen && "w-full max-w-3xl mx-auto my-4 sm:my-8 shadow-2xl"
      )}
    >
      {/* Reader Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-8 py-3 border-b border-current/10">
        <div className="flex items-center gap-2">
          {/* Tone selector */}
          <div
            role="group"
            aria-label="Reading theme"
            className="inline-flex items-center gap-1 rounded-lg border border-current/12 p-0.5"
          >
            {(
              [
                { value: "paper", label: "Paper" },
                { value: "sepia", label: "Sepia" },
                { value: "night", label: "Night" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTone(opt.value)}
                className={cn(
                  "rounded-md px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer",
                  tone === opt.value
                    ? "bg-[#8B5CF6]/20 text-current font-semibold"
                    : "opacity-60 hover:opacity-100"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Font size */}
          <div
            role="group"
            aria-label="Font size"
            className="hidden sm:inline-flex items-center gap-0.5 rounded-lg border border-current/12 p-0.5"
          >
            {(["sm", "md", "lg"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSize(opt)}
                className={cn(
                  "rounded-md px-2 py-1 font-serif uppercase transition-colors cursor-pointer",
                  opt === "sm" ? "text-[10px]" : opt === "md" ? "text-[11px]" : "text-xs",
                  size === opt
                    ? "bg-[#8B5CF6]/20 text-current font-semibold"
                    : "opacity-55 hover:opacity-100"
                )}
                aria-label={`Font size ${opt}`}
              >
                A
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-current/15 px-2.5 text-[11px] font-medium hover:bg-current/5 transition-colors cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-current/15 px-2.5 text-[11px] font-medium hover:bg-current/5 transition-colors cursor-pointer"
          >
            <FileDown className="h-3 w-3" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? "Exit zen reading mode" : "Enter zen reading mode"}
            title={fullscreen ? "Exit full screen (Esc)" : "Zen reading mode"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-current/15 hover:bg-current/5 transition-colors cursor-pointer"
          >
            {fullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="px-5 sm:px-10 md:px-14 py-8 sm:py-12 max-w-[70ch] mx-auto">
        <header className="space-y-3 pb-7 mb-8 border-b border-current/12">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] opacity-60">
            <span>
              {indexLabel ? `${indexLabel} · ` : ""}
              {formatDisplayDate(entry.date, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <span>
              {words} {words === 1 ? "word" : "words"} · ~{readMins} min read
            </span>
          </div>

          <h2 className="text-2xl sm:text-4xl font-serif font-normal tracking-tight leading-[1.18]">
            {entry.title?.trim() || formatDisplayDate(entry.date, { month: "long", day: "numeric" })}
          </h2>

          {(entry.mood || goal) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {entry.mood && (
                <Badge
                  variant="outline"
                  className="capitalize border-current/20 text-current opacity-85"
                >
                  {entry.mood}
                </Badge>
              )}
              {goal && (
                <Badge variant="accent" className="text-[10px]">
                  {goal.name}
                </Badge>
              )}
            </div>
          )}
        </header>

        {sections.length === 0 ? (
          <div className="py-12 text-center space-y-3 opacity-65">
            <BookOpen className="h-8 w-8 mx-auto opacity-50" />
            <p className="font-serif italic text-base">
              This page is blank. Switch to Write mode to add your thoughts.
            </p>
            <Button type="button" size="sm" variant="secondary" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
              Start writing
            </Button>
          </div>
        ) : (
          <div className={cn("space-y-8", READER_FONT_CLASSES[size])}>
            {sections.map((section) => (
              <section key={section.id} className="space-y-3">
                <h3
                  className={cn(
                    "flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]",
                    section.labelClass
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", section.dotClass)} />
                  {section.label}
                </h3>
                <div className="space-y-3.5">
                  {renderParagraphBlocks(section.text, section.dropCap)}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Book Page Footer & Prev / Next Navigation */}
        <footer className="mt-12 pt-5 border-t border-current/12 flex items-center justify-between gap-3">
          {onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              className="inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="truncate max-w-[120px] sm:max-w-[180px]">
                {prevLabel || "Previous"}
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-mono opacity-40">Start of journal</span>
          )}

          <span className="hidden sm:inline font-mono text-[10px] tracking-[0.14em] uppercase opacity-40">
            Year One
          </span>

          {onNext ? (
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <span className="truncate max-w-[120px] sm:max-w-[180px]">
                {nextLabel || "Next"}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <span className="text-[11px] font-mono opacity-40">Latest page</span>
          )}
        </footer>
      </div>
    </motion.article>
  );

  if (fullscreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Zen reading mode"
        className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-primary)]/96 backdrop-blur-sm p-3 sm:p-6"
      >
        {sheet}
      </div>
    );
  }

  return sheet;
}

interface JournalExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentEntry: JournalEntry;
  filteredEntries: JournalEntry[];
  allEntries: JournalEntry[];
  goalMap: Map<string, Goal>;
  authorName?: string;
}

export function JournalExportDialog({
  open,
  onOpenChange,
  currentEntry,
  filteredEntries,
  allEntries,
  goalMap,
  authorName,
}: JournalExportDialogProps) {
  const [scope, setScope] = React.useState<PdfScope>("current");
  const [theme, setTheme] = React.useState<PdfTheme>("cream");
  const [includeCover, setIncludeCover] = React.useState(true);
  const [includeBadges, setIncludeBadges] = React.useState(true);
  const [includeEmptySections, setIncludeEmptySections] = React.useState(false);

  const selectedEntries = React.useMemo(() => {
    if (scope === "current") return [currentEntry];
    if (scope === "filtered") return filteredEntries;
    return allEntries;
  }, [allEntries, currentEntry, filteredEntries, scope]);

  const totalWords = React.useMemo(
    () => selectedEntries.reduce((sum, e) => sum + countEntryWords(e), 0),
    [selectedEntries]
  );

  const buildHtml = () =>
    buildJournalPdfHtml(
      selectedEntries,
      {
        theme,
        includeCover: includeCover && (scope !== "current" || selectedEntries.length > 1),
        includeBadges,
        includeEmptySections,
        authorName,
        bookTitle:
          scope === "current"
            ? currentEntry.title?.trim() || `Journal — ${formatShortDate(currentEntry.date)}`
            : "Personal Journal",
      },
      goalMap
    );

  const handlePrintPdf = () => {
    if (selectedEntries.length === 0) {
      toast.error("No journal entries selected to export.");
      return;
    }
    const ok = exportJournalToPdf(buildHtml());
    if (ok) {
      toast.success('Print preview opened — choose "Save as PDF".');
      onOpenChange(false);
    } else {
      downloadJournalHtml(buildHtml(), `year-one-journal-${currentEntry.date}.html`);
      toast.info("Downloaded print-ready file. Open it and press Print → Save as PDF.");
    }
  };

  const handleDownloadHtml = () => {
    if (selectedEntries.length === 0) return;
    downloadJournalHtml(
      buildHtml(),
      scope === "current"
        ? `year-one-journal-${currentEntry.date}.html`
        : "year-one-journal-archive.html"
    );
    toast.success("Print-ready journal downloaded");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-[var(--accent)]" />
            Export Journal PDF
          </DialogTitle>
          <DialogDescription>
            Generate a crisp, book-quality PDF layout ready for printing or archiving.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          {/* Scope */}
          <div className="space-y-2">
            <Label className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Pages to include
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "current", label: "Current", count: 1 },
                  { id: "filtered", label: "Filtered", count: filteredEntries.length },
                  { id: "all", label: "All pages", count: allEntries.length },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={cn(
                    "flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-all cursor-pointer",
                    scope === opt.id
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  )}
                >
                  <span className="text-xs font-medium">{opt.label}</span>
                  <span className="font-mono text-[10px] text-[var(--text-tertiary)] tabular-nums mt-0.5">
                    {opt.count} {opt.count === 1 ? "page" : "pages"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Paper Style Swatches */}
          <div className="space-y-2">
            <Label className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Paper edition style
            </Label>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.keys(PDF_THEMES) as PdfTheme[]).map((key) => {
                const pal = PDF_THEMES[key];
                const active = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTheme(key)}
                    className={cn(
                      "rounded-xl border p-2 text-left transition-all cursor-pointer space-y-2",
                      active
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/40"
                        : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    {/* Live miniature paper preview */}
                    <div
                      className="h-14 rounded-lg border p-2 flex flex-col justify-between overflow-hidden"
                      style={{
                        backgroundColor: pal.bg,
                        borderColor: pal.rule,
                        color: pal.ink,
                      }}
                    >
                      <div
                        className="h-1 w-8 rounded-full"
                        style={{ backgroundColor: pal.accent }}
                      />
                      <div className="space-y-1">
                        <div
                          className="h-1.5 w-full rounded-full opacity-75"
                          style={{ backgroundColor: pal.ink }}
                        />
                        <div
                          className="h-1 w-4/5 rounded-full opacity-40"
                          style={{ backgroundColor: pal.ink }}
                        />
                        <div
                          className="h-1 w-3/5 rounded-full opacity-35"
                          style={{ backgroundColor: pal.ink }}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                      {pal.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Options */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Cover &amp; Table of Contents
                </p>
                <p className="text-[10px] text-[var(--text-tertiary)]">
                  Added automatically when exporting multiple pages.
                </p>
              </div>
              <Switch checked={includeCover} onCheckedChange={setIncludeCover} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Mood &amp; goal badges
                </p>
                <p className="text-[10px] text-[var(--text-tertiary)]">
                  Show subtle pills beneath each page heading.
                </p>
              </div>
              <Switch checked={includeBadges} onCheckedChange={setIncludeBadges} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Include empty sections
                </p>
                <p className="text-[10px] text-[var(--text-tertiary)]">
                  Keep blank prompts visible on the PDF page.
                </p>
              </div>
              <Switch
                checked={includeEmptySections}
                onCheckedChange={setIncludeEmptySections}
              />
            </div>
          </div>

          {/* Summary */}
          <p className="text-[11px] text-[var(--text-secondary)]">
            Ready to export{" "}
            <strong className="font-mono text-[var(--text-primary)]">
              {selectedEntries.length}
            </strong>{" "}
            {selectedEntries.length === 1 ? "page" : "pages"} ({totalWords.toLocaleString()} words).
            In the print dialog, choose{" "}
            <strong className="text-[var(--text-primary)]">Save as PDF</strong>.
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadHtml}>
            <Download className="h-3.5 w-3.5" />
            Save HTML
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={selectedEntries.length === 0}
            onClick={handlePrintPdf}
          >
            <FileDown className="h-3.5 w-3.5" />
            Export PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
