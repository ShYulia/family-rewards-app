/**
 * Israel-time date helpers that do not depend on the device time zone or on Intl support.
 *
 * Israel Standard Time is UTC+2. Daylight time (UTC+3) runs from the Friday before the last
 * Sunday of March at 02:00 local time until the last Sunday of October at 02:00 local time
 * (rules in force since 2013).
 */

const HOUR = 3_600_000;

function lastSundayUtc(year: number, monthIndex: number): number {
  // Day 0 of the next month is the last day of this month.
  const last = new Date(Date.UTC(year, monthIndex + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** UTC instants at which daylight time starts and ends in Israel for a given year. */
export function israelDstBounds(year: number): { start: number; end: number } {
  const startDay = lastSundayUtc(year, 2) - 2; // Friday before the last Sunday of March
  // 02:00 local standard time (UTC+2) is 00:00 UTC.
  const start = Date.UTC(year, 2, startDay, 0);
  // 02:00 local daylight time (UTC+3) is 23:00 UTC on the previous day.
  const end = Date.UTC(year, 9, lastSundayUtc(year, 9), 2) - 3 * HOUR;
  return { start, end };
}

export function israelOffsetHours(instant: Date): number {
  const { start, end } = israelDstBounds(instant.getUTCFullYear());
  const t = instant.getTime();
  return t >= start && t < end ? 3 : 2;
}

export interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number;
  weekday: number; // 0 = Sunday
  hour: number;
  minute: number;
}

export function israelParts(instant: Date): LocalParts {
  const shifted = new Date(instant.getTime() + israelOffsetHours(instant) * HOUR);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" in Israel time — the calendar day a record belongs to. */
export function israelDate(instant: Date = new Date()): string {
  const p = israelParts(instant);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Whole days between two "YYYY-MM-DD" strings (b - a). */
export function daysBetween(a: string, b: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(b) - toUtc(a)) / (24 * HOUR));
}

/** "DD.MM" for display. */
export function shortDate(localDate: string): string {
  const [, m, d] = localDate.split('-');
  return `${d}.${m}`;
}

/** "HH:MM" in Israel time. */
export function israelTime(instant: Date): string {
  const p = israelParts(instant);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** The instant of "YYYY-MM-DD" + "HH:MM" on an Israel clock (daylight time included). */
export function israelInstant(localDate: string, time: string): Date {
  const [y, m, d] = localDate.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  // Try standard time first, then daylight time; keep the one that reads back as the same wall time.
  for (const offset of [2, 3]) {
    const instant = new Date(wall - offset * HOUR);
    if (israelOffsetHours(instant) === offset) return instant;
  }
  // A wall time skipped by the spring change (02:00–03:00) doesn't exist: use the moment after it.
  return new Date(wall - 2 * HOUR);
}
