import { DEFAULT_TIMEZONE } from './constants.js';

export type LocalParts = {
  year: number;
  month: number;
  /** Two-digit day of month, e.g. "07" */
  day: string;
  /** YYYY-MM-DD */
  dateKey: string;
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatterCache.set(tz, fmt);
  }
  return fmt;
}

/**
 * Settings of type `select` come back as an array (e.g. ['America/New_York']).
 * Accept an array or a string, and fall back to the default for anything
 * missing or not a valid IANA zone.
 */
export function resolveTimezone(raw: unknown): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !value.trim()) return DEFAULT_TIMEZONE;
  try {
    formatterFor(value.trim());
    return value.trim();
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function getLocalParts(date: Date, tz: string): LocalParts {
  const parts = formatterFor(tz).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const y = get('year');
  const m = get('month');
  const d = get('day');
  return { year: parseInt(y, 10), month: parseInt(m, 10), day: d, dateKey: `${y}-${m}-${d}` };
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** Shift a (year, month 1..12) pair by a number of months. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const m0 = month - 1 + delta;
  return { year: year + Math.floor(m0 / 12), month: (((m0 % 12) + 12) % 12) + 1 };
}

/**
 * The `count` calendar days ending the day before `today`, oldest first.
 * Pure calendar arithmetic on the local date, so DST does not matter.
 */
export function previousDays(today: LocalParts, count: number): LocalParts[] {
  const out: LocalParts[] = [];
  for (let i = count; i >= 1; i--) {
    const d = new Date(Date.UTC(today.year, today.month - 1, parseInt(today.day, 10) - i));
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = String(d.getUTCDate()).padStart(2, '0');
    out.push({ year, month, day, dateKey: `${monthKey(year, month)}-${day}` });
  }
  return out;
}

/** ISO 8601 week number (1..53) of a UTC calendar date. */
export function isoWeekNumber(date: Date): number {
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = (tmp.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  tmp.setUTCDate(tmp.getUTCDate() - dayNum + 3); // Thursday of this week
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.floor((tmp.getTime() - yearStart.getTime()) / 86_400_000 / 7) + 1;
}
