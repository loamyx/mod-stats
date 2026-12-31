import { describe, expect, it } from 'vitest';
import {
  getLocalParts,
  isoWeekNumber,
  previousDays,
  resolveTimezone,
  shiftMonth,
} from '../src/time.js';

describe('resolveTimezone', () => {
  it('unwraps select-style arrays', () => {
    expect(resolveTimezone(['Europe/Berlin'])).toBe('Europe/Berlin');
  });
  it('falls back for missing or invalid values', () => {
    expect(resolveTimezone(undefined)).toBe('America/New_York');
    expect(resolveTimezone([])).toBe('America/New_York');
    expect(resolveTimezone('Not/AZone')).toBe('America/New_York');
  });
});

describe('getLocalParts', () => {
  it('buckets by the local calendar day, not UTC', () => {
    // 03:30 UTC on Jan 1 is still Dec 31 in New York.
    const d = new Date('2027-01-01T03:30:00Z');
    expect(getLocalParts(d, 'America/New_York')).toEqual({
      year: 2026, month: 12, day: '31', dateKey: '2026-12-31',
    });
    expect(getLocalParts(d, 'UTC').dateKey).toBe('2027-01-01');
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries', () => {
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2027, 2, -2)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });
});

describe('previousDays', () => {
  it('returns the 7 days before today, across a month boundary', () => {
    const days = previousDays({ year: 2027, month: 1, day: '04', dateKey: '2027-01-04' }, 7);
    expect(days.map((d) => d.dateKey)).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
  });
});

describe('isoWeekNumber', () => {
  it('handles year edges', () => {
    expect(isoWeekNumber(new Date(Date.UTC(2027, 0, 1)))).toBe(53); // Fri, week 53 of 2026
    expect(isoWeekNumber(new Date(Date.UTC(2027, 0, 4)))).toBe(1);
    expect(isoWeekNumber(new Date(Date.UTC(2026, 11, 28)))).toBe(53);
    expect(isoWeekNumber(new Date(Date.UTC(2025, 11, 29)))).toBe(1); // Mon, week 1 of 2026
    expect(isoWeekNumber(new Date(Date.UTC(2026, 5, 15)))).toBe(25);
  });
});
