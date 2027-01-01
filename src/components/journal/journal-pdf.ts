import type { Goal, JournalEntry } from "@/lib/types";
import { formatDisplayDate } from "@/lib/utils";

export type PdfTheme = "cream" | "minimal" | "sepia";
export type PdfScope = "current" | "filtered" | "all";

export interface JournalPdfOptions {
  theme: PdfTheme;
  includeCover: boolean;
  includeBadges: boolean;
  includeEmptySections: boolean;
  authorName?: string;
  bookTitle?: string;
}

interface ThemePalette {
  label: string;
  description: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  rule: string;
  marginLine: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
}

export const PDF_THEMES: Record<PdfTheme, ThemePalette> = {
  cream: {
    label: "Classic Cream",
    description: "Warm archival book paper with soft indigo & sage accents",
    bg: "#FCF9F2",
    surface: "#F5F0E5",
    ink: "#1F1D19",
    muted: "#6B6458",
    rule: "rgba(31, 29, 25, 0.12)",
    marginLine: "rgba(186, 76, 92, 0.34)",
    accent: "#4748CF",
    accentSoft: "rgba(71, 72, 207, 0.09)",
    success: "#3F6D26",
    successSoft: "rgba(78, 125, 50, 0.1)",
  },
  minimal: {
    label: "Minimal White",
    description: "Crisp gallery-white editorial layout ideal for laser printing",
    bg: "#FFFFFF",
    surface: "#F6F6F9",
    ink: "#111116",
    muted: "#616170",
    rule: "rgba(17, 17, 22, 0.1)",
    marginLine: "rgba(71, 72, 207, 0.25)",
    accent: "#1919B6",
    accentSoft: "rgba(25, 25, 182, 0.07)",
    success: "#3D6A27",
    successSoft: "rgba(98, 149, 67, 0.09)",
  },
  sepia: {
    label: "Warm Sepia",
    description: "Vintage linen stationery tones for timeless personal keepsakes",
    bg: "#F4ECD8",
    surface: "#EBE0C6",
    ink: "#2E2417",
    muted: "#705C44",
    rule: "rgba(46, 36, 23, 0.14)",
    marginLine: "rgba(162, 72, 58, 0.32)",
    accent: "#6D4C2F",
    accentSoft: "rgba(109, 76, 47, 0.1)",
    success: "#4B6329",
    successSoft: "rgba(75, 99, 41, 0.11)",
  },
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderParagraphs(text: string, useDropCap = false): string {
  const cleaned = text.trim();
  if (!cleaned) return "";
  const blocks = cleaned.split(/\n{2,}/);
  return blocks
    .map((block, idx) => {
      const safe = escapeHtml(block.trim()).replace(/\n/g, "<br/>");
      const cls = useDropCap && idx === 0 && block.trim().length >= 100 ? "lead-p drop-cap" : "body-p";
      return `<p class="${cls}">${safe}</p>`;
    })
    .join("");
}

export function countEntryWords(entry: JournalEntry): number {
  const joined = [
    entry.title,
    entry.freeWriting,
    entry.achievements,
    entry.lessonsLearned,
    entry.tomorrowPriorities,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (!joined) return 0;
  return joined.split(/\s+/).length;
}

export function estimateReadMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / 210));
}

function buildSection(
  label: string,
  content: string,
  accentColor: string,
  includeEmpty: boolean,
  dropCap = false
): string {
  const hasText = Boolean(content && content.trim());
  if (!hasText && !includeEmpty) return "";
  return `
    <section class="entry-section">
      <div class="section-heading" style="color: ${accentColor}">
        <span class="section-dot" style="background: ${accentColor}"></span>
        <span>${escapeHtml(label)}</span>
      </div>
      ${
        hasText
          ? renderParagraphs(content, dropCap)
          : `<p class="empty-note">No notes recorded for this section.</p>`
      }
    </section>
  `;
}

export function buildJournalPdfHtml(
  entries: JournalEntry[],
  options: JournalPdfOptions,
  goalMap: Map<string, Goal>
): string {
  const pal = PDF_THEMES[options.theme];
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const totalWords = sorted.reduce((sum, e) => sum + countEntryWords(e), 0);
  const firstDate = sorted[0]?.date;
  const lastDate = sorted[sorted.length - 1]?.date;
  const rangeLabel =
    sorted.length === 0
      ? "No entries"
      : firstDate === lastDate
        ? formatDisplayDate(firstDate, { month: "long", day: "numeric", year: "numeric" })
        : `${formatDisplayDate(firstDate, { month: "short", day: "numeric", year: "numeric" })} — ${formatDisplayDate(lastDate, { month: "short", day: "numeric", year: "numeric" })}`;

  const bookTitle = options.bookTitle?.trim() || "Personal Journal";
  const authorLine = options.authorName?.trim()
    ? `<p class="cover-author">${escapeHtml(options.authorName.trim())}</p>`
    : "";

  const coverHtml =
    options.includeCover && sorted.length > 0
      ? `
    <div class="cover-page">
      <div class="cover-top">
        <div class="brand-mark">
          <svg viewBox="0 0 64 64" width="38" height="38" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B0B12"/>
            <path d="M21 43L31 21L41 43" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M18 48H46" stroke="${pal.accent}" stroke-width="3.5" stroke-linecap="round"/>
            <circle cx="44" cy="20" r="4.5" fill="#629543"/>
          </svg>
          <span>Year One</span>
        </div>
        <span class="cover-kicker">PRIVATE ARCHIVE</span>
      </div>

      <div class="cover-center">
        <div class="cover-ornament"></div>
        <h1 class="cover-title">${escapeHtml(bookTitle)}</h1>
        <p class="cover-range">${escapeHtml(rangeLabel)}</p>
        ${authorLine}
      </div>

      <div class="cover-stats">
        <div class="cover-stat">
          <span class="stat-value">${sorted.length}</span>
          <span class="stat-label">${sorted.length === 1 ? "PAGE" : "PAGES"}</span>
        </div>
        <div class="cover-divider"></div>
        <div class="cover-stat">
          <span class="stat-value">${totalWords.toLocaleString()}</span>
          <span class="stat-label">WORDS</span>
        </div>
        <div class="cover-divider"></div>
        <div class="cover-stat">
          <span class="stat-value">${estimateReadMinutes(totalWords)} min</span>
          <span class="stat-label">READ TIME</span>
        </div>
      </div>
    </div>
  `
      : "";

  const tocHtml =
    options.includeCover && sorted.length > 1
      ? `
    <div class="toc-page">
      <div class="eyebrow">INDEX</div>
      <h2 class="toc-title">Table of Contents</h2>
      <div class="toc-list">
        ${sorted
          .map((e, i) => {
            const label = e.title?.trim() || "Untitled Reflection";
            const dStr = formatDisplayDate(e.date, {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            return `
            <div class="toc-row">
              <span class="toc-num">${String(i + 1).padStart(2, "0")}</span>
              <span class="toc-name">${escapeHtml(label)}</span>
              <span class="toc-dots"></span>
              <span class="toc-date">${escapeHtml(dStr)}</span>
            </div>`;
          })
          .join("")}
      </div>
    </div>
  `
      : "";

  const entriesHtml = sorted
    .map((entry, idx) => {
      const words = countEntryWords(entry);
      const mins = estimateReadMinutes(words);
      const goal = entry.goalId ? goalMap.get(entry.goalId) : undefined;
      const heading = entry.title?.trim() || formatDisplayDate(entry.date, { month: "long", day: "numeric" });
      const dateStr = formatDisplayDate(entry.date, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      });

      const badges: string[] = [];
      if (options.includeBadges && entry.mood) {
        badges.push(
          `<span class="pill pill-mood">${escapeHtml(
            entry.mood.charAt(0).toUpperCase() + entry.mood.slice(1)
          )}</span>`
        );
      }
      if (options.includeBadges && goal) {
        badges.push(`<span class="pill pill-goal">${escapeHtml(goal.name)}</span>`);
      }

      const sections = [
        buildSection(
          "Notes & Thoughts",
          entry.freeWriting,
          pal.ink,
          options.includeEmptySections,
          true
        ),
        buildSection(
          "Achievements & Wins",
          entry.achievements,
          pal.success,
          options.includeEmptySections
        ),
        buildSection(
          "Lessons Learned",
          entry.lessonsLearned,
          pal.accent,
          options.includeEmptySections
        ),
        buildSection(
          "Tomorrow's Priorities",
          entry.tomorrowPriorities,
          pal.muted,
          options.includeEmptySections
        ),
      ].join("");

      const hasAnySection = Boolean(sections.trim());

      return `
      <article class="entry-page">
        <header class="entry-header">
          <div class="entry-meta-top">
            <span class="eyebrow">PAGE ${String(idx + 1).padStart(2, "0")} · ${escapeHtml(dateStr.toUpperCase())}</span>
            <span class="entry-stats">${words} ${words === 1 ? "word" : "words"} · ~${mins} min read</span>
          </div>
          <h2 class="entry-title">${escapeHtml(heading)}</h2>
          ${badges.length > 0 ? `<div class="pill-row">${badges.join("")}</div>` : ""}
        </header>

        <div class="entry-body">
          ${
            hasAnySection
              ? sections
              : `<p class="empty-note">This journal page has no written text yet.</p>`
          }
        </div>

        <footer class="entry-footer">
          <span>Year One · Private Journal</span>
          <span>${escapeHtml(entry.date)}</span>
        </footer>
      </article>
    `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(bookTitle)} — Year One</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 14mm 16mm 14mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: ${pal.bg};
      color: ${pal.ink};
      font-family: Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, "Times New Roman", serif;
      line-height: 1.72;
      font-size: 11pt;
    }
    .cover-page {
      min-height: 260mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 20mm 16mm;
      background: ${pal.bg};
      border: 1px solid ${pal.rule};
      border-radius: 6px;
      page-break-after: always;
    }
    .cover-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid ${pal.rule};
      padding-bottom: 14px;
    }
    .brand-mark {
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.16em;
      color: ${pal.ink};
    }
    .cover-kicker {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 9px;
      letter-spacing: 0.2em;
      color: ${pal.muted};
    }
    .cover-center {
      text-align: center;
      padding: 24mm 0;
    }
    .cover-ornament {
      width: 56px;
      height: 3px;
      margin: 0 auto 22px;
      border-radius: 99px;
      background: linear-gradient(90deg, #1919B6, ${pal.accent}, #629543);
    }
    .cover-title {
      font-size: 36pt;
      font-weight: 400;
      letter-spacing: -0.02em;
      margin: 0 0 12px;
      line-height: 1.12;
      color: ${pal.ink};
    }
    .cover-range {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10pt;
      color: ${pal.muted};
      margin: 0;
      letter-spacing: 0.04em;
    }
    .cover-author {
      margin: 26px 0 0;
      font-size: 13pt;
      font-style: italic;
      color: ${pal.muted};
    }
    .cover-stats {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 28px;
      padding-top: 18px;
      border-top: 1px solid ${pal.rule};
    }
    .cover-stat {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .stat-value {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 16pt;
      font-weight: 600;
      color: ${pal.ink};
    }
    .stat-label {
      font-family: ui-sans-serif, system-ui, sans-serif;
      font-size: 7.5pt;
      letter-spacing: 0.18em;
      color: ${pal.muted};
    }
    .cover-divider {
      width: 1px;
      height: 32px;
      background: ${pal.rule};
    }

    .toc-page {
      min-height: 256mm;
      padding: 16mm 14mm;
      page-break-after: always;
    }
    .toc-title {
      font-size: 22pt;
      font-weight: 400;
      margin: 6px 0 22px;
      padding-bottom: 10px;
      border-bottom: 1px solid ${pal.rule};
    }
    .toc-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .toc-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      font-size: 10.5pt;
      break-inside: avoid;
    }
    .toc-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8.5pt;
      color: ${pal.muted};
      width: 22px;
      flex-shrink: 0;
    }
    .toc-name {
      font-weight: 500;
      color: ${pal.ink};
    }
    .toc-dots {
      flex: 1;
      border-bottom: 1px dotted ${pal.rule};
      margin: 0 4px;
      transform: translateY(-3px);
    }
    .toc-date {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8.5pt;
      color: ${pal.muted};
      flex-shrink: 0;
    }

    .entry-page {
      position: relative;
      padding: 10mm 12mm 12mm 16mm;
      border-left: 2px solid ${pal.marginLine};
      min-height: 248mm;
      display: flex;
      flex-direction: column;
      page-break-after: always;
    }
    .entry-page:last-of-type {
      page-break-after: auto;
    }
    .entry-header {
      padding-bottom: 14px;
      margin-bottom: 18px;
      border-bottom: 1px solid ${pal.rule};
      break-inside: avoid;
    }
    .entry-meta-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }
    .eyebrow {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8pt;
      letter-spacing: 0.16em;
      color: ${pal.muted};
    }
    .entry-stats {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8pt;
      color: ${pal.muted};
    }
    .entry-title {
      font-size: 24pt;
      font-weight: 400;
      line-height: 1.2;
      margin: 0;
      letter-spacing: -0.015em;
      color: ${pal.ink};
    }
    .pill-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }
    .pill {
      display: inline-block;
      font-family: ui-sans-serif, system-ui, sans-serif;
      font-size: 8pt;
      font-weight: 600;
      padding: 2px 9px;
      border-radius: 99px;
      letter-spacing: 0.02em;
    }
    .pill-mood {
      background: ${pal.surface};
      color: ${pal.ink};
      border: 1px solid ${pal.rule};
    }
    .pill-goal {
      background: ${pal.accentSoft};
      color: ${pal.accent};
      border: 1px solid rgba(71, 72, 207, 0.2);
    }

    .entry-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .entry-section {
      break-inside: avoid;
    }
    .section-heading {
      display: flex;
      align-items: center;
      gap: 7px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8pt;
      font-weight: 600;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .section-dot {
      width: 6px;
      height: 6px;
      border-radius: 99px;
      display: inline-block;
    }
    .body-p, .lead-p {
      margin: 0 0 10px;
      font-size: 11pt;
      line-height: 1.78;
      color: ${pal.ink};
      text-align: left;
      orphans: 3;
      widows: 3;
    }
    .drop-cap::first-letter {
      float: left;
      font-size: 3.1em;
      line-height: 0.86;
      padding-right: 7px;
      padding-top: 3px;
      font-weight: 400;
      color: ${pal.accent};
    }
    .empty-note {
      font-style: italic;
      color: ${pal.muted};
      font-size: 10pt;
      margin: 0;
    }
    .entry-footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid ${pal.rule};
      display: flex;
      justify-content: space-between;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 7.5pt;
      letter-spacing: 0.12em;
      color: ${pal.muted};
      break-inside: avoid;
    }
    @media screen {
      body {
        max-width: 210mm;
        margin: 24px auto;
        box-shadow: 0 24px 60px -24px rgba(0,0,0,0.22);
      }
    }
  </style>
</head>
<body>
  ${coverHtml}
  ${tocHtml}
  ${entriesHtml}
</body>
</html>`;
}

/**
 * Triggers a clean native Print -> Save as PDF dialog using a hidden iframe
 * (avoids popup blockers and preserves crisp vector typography).
 */
export function exportJournalToPdf(html: string): boolean {
  if (typeof document === "undefined") return false;
  try {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      iframe.remove();
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          iframe.remove();
        }, 1200);
      }
    };

    window.setTimeout(triggerPrint, 280);
    return true;
  } catch {
    return false;
  }
}

export function downloadJournalHtml(html: string, filename: string): void {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
