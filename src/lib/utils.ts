import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { DateFormatPreference } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatDateKey(date: Date, timeZone: string = "UTC"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value ?? String(date.getFullYear());
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getTodayKey(timeZone: string = "UTC"): string {
  return formatDateKey(new Date(), timeZone);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1));
}

export function addDaysToKey(dateKey: string, days: number): string {
  const dt = parseDateKey(dateKey);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function formatDateWithPreference(
  dateKey: string,
  pref: DateFormatPreference = "MMM d, yyyy"
): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey || "—";
  const [y, m, d] = dateKey.split("-");
  if (pref === "yyyy-MM-dd") return dateKey;
  if (pref === "dd/MM/yyyy") return `${d}/${m}/${y}`;
  if (pref === "MM/dd/yyyy") return `${m}/${d}/${y}`;
  return formatDisplayDate(dateKey, { month: "short", day: "numeric", year: "numeric" });
}

export function formatDisplayDate(
  dateKey: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }
): string {
  const dt = parseDateKey(dateKey);
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: "UTC",
  }).format(dt);
}

export function formatShortDate(dateKey: string): string {
  return formatDisplayDate(dateKey, {
    month: "short",
    day: "numeric",
  });
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getDayOfYear(dateKey: string): number {
  const dt = parseDateKey(dateKey);
  const start = Date.UTC(dt.getUTCFullYear(), 0, 1);
  return Math.floor((dt.getTime() - start) / 86_400_000) + 1;
}

export function getYearStats(dateKey: string) {
  const year = Number(dateKey.slice(0, 4)) || new Date().getFullYear();
  const totalDays = getDaysInYear(year);
  const dayOfYear = Math.min(Math.max(getDayOfYear(dateKey), 1), totalDays);
  const daysRemaining = Math.max(totalDays - dayOfYear, 0);
  const percentElapsed = Math.round((dayOfYear / totalDays) * 1000) / 10;
  return { year, dayOfYear, totalDays, daysRemaining, percentElapsed };
}

export function getAllDatesInYear(year: number): string[] {
  const total = getDaysInYear(year);
  const dates: string[] = [];
  const start = new Date(Date.UTC(year, 0, 1));
  for (let i = 0; i < total; i++) {
    const dt = new Date(start.getTime() + i * 86_400_000);
    dates.push(dt.toISOString().slice(0, 10));
  }
  return dates;
}

export function getWeekDates(dateKey: string, weekStartDay: 0 | 1 = 1): string[] {
  const dt = parseDateKey(dateKey);
  const dow = dt.getUTCDay();
  const offset = (dow - weekStartDay + 7) % 7;
  const startKey = addDaysToKey(dateKey, -offset);
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(startKey, i));
}

export function getGreeting(timeZone: string = "UTC"): string {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hour12: false,
    }).format(new Date());
    const hour = Number(hourStr);
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  } catch {
    return "Welcome back";
  }
}

export function formatCurrency(value: number, compact: boolean = false): string {
  if (!Number.isFinite(value)) return "$0";
  if (compact && Math.abs(value) >= 1000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatNumber(value: number, compact: boolean = false): string {
  if (!Number.isFinite(value)) return "0";
  if (compact && Math.abs(value) >= 1000) {
    return new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat("en-US").format(value);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

export function safePercent(current: number, target: number): number {
  if (!target || target <= 0) return 0;
  return clamp(Math.round((current / target) * 100), 0, 100);
}

export function generateId(prefix?: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return prefix
    ? `${prefix}_${Date.now().toString(36)}_${rand}`
    : `${Date.now().toString(36)}_${rand}`;
}

export function monthLabel(monthIndex: number): string {
  return (
    [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ][monthIndex] ?? ""
  );
}

export function monthFullLabel(monthIndex: number): string {
  return (
    [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ][monthIndex] ?? ""
  );
}

export function weekdayShortLabel(dow: number): string {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow] ?? "";
}

/**
 * Strictly validates a calendar YYYY-MM-DD key including leap years & month lengths.
 * Never uses timezone-sensitive `new Date("YYYY-MM-DD")`.
 */
export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 1900 || y > 2199 || m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function toDateKeyFromParts(year: number, monthIndex: number, day: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, day));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function compareDateKeys(a: string, b: string): number {
  return a.localeCompare(b);
}

/**
 * Centralized local calendar date utilities (YYYY-MM-DD, never UTC-midnight shifted).
 */
export function getLocalDateString(
  date: Date = new Date(),
  timeZone: string = detectBrowserTimezone()
): string {
  return formatDateKey(date, timeZone);
}

export function parseLocalDate(dateKey: string): Date {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Invalid local date key: "${dateKey}"`);
  }
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function formatLocalDate(
  dateKey: string,
  pref: DateFormatPreference = "MMM d, yyyy"
): string {
  if (!isValidDateKey(dateKey)) return "—";
  return formatDateWithPreference(dateKey, pref);
}

export function addDays(dateKey: string, days: number): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  return addDaysToKey(dateKey, days);
}

export function addMonths(dateKey: string, months: number): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split("-").map(Number);
  const targetYear = y + Math.floor((m - 1 + months) / 12);
  const targetMonth = (((m - 1 + months) % 12) + 12) % 12;
  const maxDay = getDaysInMonth(targetYear, targetMonth);
  const safeDay = Math.min(d, maxDay);
  return toDateKeyFromParts(targetYear, targetMonth, safeDay);
}

export function compareLocalDates(a: string, b: string): number {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  return a.localeCompare(b);
}

export function getStartOfLocalDay(dateKey: string): Date {
  return parseLocalDate(dateKey);
}

export function getEndOfLocalDay(dateKey: string): Date {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Invalid local date key: "${dateKey}"`);
  }
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}

/**
 * Formats an HH:mm 24-hour stored string into either "9:30 AM" (12h) or "09:30" (24h).
 */
export function formatTimeDisplay(
  hhmm: string | undefined,
  format: "12h" | "24h" = "12h"
): string {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return "";
  const [hRaw, mRaw] = hhmm.split(":").map(Number);
  if (hRaw < 0 || hRaw > 23 || mRaw < 0 || mRaw > 59) return "";
  const mm = String(mRaw).padStart(2, "0");
  if (format === "24h") {
    return `${String(hRaw).padStart(2, "0")}:${mm}`;
  }
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${mm} ${period}`;
}

export function isValidTimeHHMM(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Returns the current HH:mm time string in the specified IANA timezone.
 */
export function getCurrentTimeHHMM(timeZone: string = "UTC"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const h = parts.find((p) => p.type === "hour")?.value ?? "09";
    const m = parts.find((p) => p.type === "minute")?.value ?? "00";
    return `${h === "24" ? "00" : h}:${m}`;
  } catch {
    return "09:00";
  }
}

/**
 * Returns a human-friendly UTC offset label for an IANA timezone, e.g. "GMT+3".
 */
export function getTimezoneOffsetLabel(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    return parts.find((p) => p.type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
}

/**
 * Parses common keyboard time entries like "9:30", "0930", "2:15 pm", "14:45".
 */
export function parseTimeInput(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  const match = s.match(/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a|p)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  const mer = match[3];
  if (minute < 0 || minute > 59) return null;
  if (mer === "am" || mer === "a") {
    if (hour < 1 || hour > 12) return null;
    if (hour === 12) hour = 0;
  } else if (mer === "pm" || mer === "p") {
    if (hour < 1 || hour > 12) return null;
    if (hour !== 12) hour += 12;
  } else {
    if (hour < 0 || hour > 23) return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function getAllSupportedTimezones(): string[] {
  try {
    if (typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function") {
      return Intl.supportedValuesOf("timeZone");
    }
  } catch {
    // Fallback handled by caller
  }
  return [];
}
