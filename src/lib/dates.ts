/**
 * Pure, timezone-independent calendar date helpers (YYYY-MM-DD).
 * Uses UTC midnight integer arithmetic so Asia/Dhaka (+06:00), UTC, and Americas
 * always produce the exact same calendar date.
 */

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function parseIsoDateParts(iso: string | undefined | null): DateParts | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2150) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function formatIsoDateParts(parts: DateParts): string {
  const y = String(parts.year).padStart(4, '0');
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidRealDateIso(iso: string | undefined | null): boolean {
  return parseIsoDateParts(iso) !== null;
}

export function isoToUtcDayNumber(iso: string): number | null {
  const parts = parseIsoDateParts(iso);
  if (!parts) return null;
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}

export function utcDayNumberToIso(dayNumber: number): string {
  const d = new Date(dayNumber * 86_400_000);
  return formatIsoDateParts({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  });
}

export function addDaysIso(iso: string, days: number): string | null {
  const dayNum = isoToUtcDayNumber(iso);
  if (dayNum === null || !Number.isFinite(days)) return null;
  return utcDayNumberToIso(dayNum + Math.trunc(days));
}

export function diffDaysIso(fromIso: string, toIso: string): number | null {
  const fromNum = isoToUtcDayNumber(fromIso);
  const toNum = isoToUtcDayNumber(toIso);
  if (fromNum === null || toNum === null) return null;
  return toNum - fromNum;
}

/**
 * Returns local calendar date (YYYY-MM-DD) for a Date instance without UTC shift.
 */
export function localTodayIso(now = new Date()): string {
  return formatIsoDateParts({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  });
}

export function isFutureDateIso(iso: string, now = new Date()): boolean {
  const diff = diffDaysIso(localTodayIso(now), iso);
  if (diff === null) return false;
  return diff > 0;
}

export function isExpiredDateIso(iso: string | undefined, now = new Date()): boolean {
  if (!iso) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const diff = diffDaysIso(localTodayIso(now), iso);
    return diff !== null && diff < 0;
  }
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return ts < now.getTime();
}
