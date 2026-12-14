/**
 * Push reminders for children's one-time tasks (D94, D95). Pure, no Firebase imports.
 *
 * A one-time task with a reminder time is reminded on its date at that time and, while it stays
 * open, again every next day at the same time (it carries forward until a parent marks it done).
 * Each reminder is one Cloud Task through the same pipeline as the parents' tasks (D90); after
 * one is sent, the next day's is planned.
 */
import { addDays, isDateStr, isTimeStr } from './logic/week.js';

/** Sent at the reminder time itself (no lead). */
export const ONE_TIME_LEAD_MS = 0;
/** A reminder may still go out up to 30 minutes late (Cloud Tasks retries); after that, wait for the next day. */
export const ONE_TIME_GRACE_MS = 30 * 60_000;

const ISRAEL = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jerusalem',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Israel's offset from UTC at `ms`, in ms (+2 h in winter, +3 h in summer). */
function israelOffsetMs(ms: number): number {
  const parts = Object.fromEntries(ISRAEL.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** "YYYY-MM-DD" + "HH:MM" on the Israeli clock → the instant (ms since epoch). */
export function israelInstantMs(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const first = wall - israelOffsetMs(wall);
  return wall - israelOffsetMs(first);
}

/** "YYYY-MM-DD" and "HH:MM" on the Israeli clock at `ms`. */
export function israelClockOf(ms: number): { date: string; time: string } {
  const iso = new Date(ms + israelOffsetMs(ms)).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** Today's date on the Israeli clock. */
export function israelDateOf(ms: number): string {
  return new Date(ms + israelOffsetMs(ms)).toISOString().slice(0, 10);
}

/**
 * The reminder that is currently due for a one-time task: the first daily occurrence (on or after
 * its date, at its reminder time) that comes after the last one already sent and is not more than
 * the grace period in the past. Null when there is nothing to remind.
 */
export function oneTimeDueMs(date: unknown, reminderTime: unknown, lastSentDueMs: number | null, nowMs: number, graceMs = ONE_TIME_GRACE_MS): number | null {
  if (!isDateStr(date) || !isTimeStr(reminderTime)) return null;
  // Start no earlier than yesterday (Israel time): older days can never be due any more.
  const yesterday = addDays(israelDateOf(nowMs), -1);
  let day = date > yesterday ? date : yesterday;
  for (let i = 0; i < 4; i++, day = addDays(day, 1)) {
    const at = israelInstantMs(day, reminderTime);
    if (lastSentDueMs !== null && at <= lastSentDueMs) continue;
    if (at + graceMs <= nowMs) continue;
    return at;
  }
  return null;
}

/** The tablet notification: friendly, never negative. */
export function oneTimeReminderText(title: string): { title: string; body: string } {
  return { title: 'הגיע הזמן! 🦋', body: title };
}
