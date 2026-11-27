/**
 * Pure calendar, task and pocket-money rules shared by the Cloud Functions and the app.
 * Deliberately has NO imports so the app (Metro) and the functions (Node) can both use it.
 *
 * Dates are "YYYY-MM-DD" strings that already represent an Israel calendar day.
 * Weekdays: 0 = Sunday … 4 = Thursday, 5 = Friday, 6 = Saturday.
 *
 * Household tasks run Sunday–Thursday only. Friday and Saturday are days off (no tasks, no
 * reminders); hearts and sad faces work every day. Friday is pay day: the payment on Friday F
 * covers that week's task days, Sunday (F − 5) through Thursday (F − 1).
 */

export type DateStr = string;

const DAY_MS = 86_400_000;

export const TASK_WEEKDAYS = [0, 1, 2, 3, 4] as const; // Sunday–Thursday
export const FRIDAY = 5;
export const SATURDAY = 6;
export const DEFAULT_WEEKLY_MAX_AGOROT = 2000; // 20 ILS
export const SAD_THRESHOLD = 3;

export function isDateStr(value: unknown): value is DateStr {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** "HH:MM", 24-hour clock. */
export function isTimeStr(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function toUtc(d: DateStr): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
}

function fromUtc(ms: number): DateStr {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(d: DateStr, n: number): DateStr {
  return fromUtc(toUtc(d) + n * DAY_MS);
}

export function weekdayOf(d: DateStr): number {
  return new Date(toUtc(d)).getUTCDay();
}

/** All dates from start to end, inclusive. */
export function datesBetween(start: DateStr, end: DateStr): DateStr[] {
  const out: DateStr[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The Sunday that starts the calendar / sad-face counting week containing `d`. */
export function sundayOf(d: DateStr): DateStr {
  return addDays(d, -weekdayOf(d));
}

/** True for Sunday–Thursday, the only days that can have household tasks. */
export function isTaskWeekday(d: DateStr): boolean {
  return weekdayOf(d) <= 4;
}

/** The Friday on which a task day `d` is paid (the next Friday strictly after `d`). */
export function payoutFridayFor(d: DateStr): DateStr {
  const ahead = (FRIDAY - weekdayOf(d) + 7) % 7 || 7;
  return addDays(d, ahead);
}

/** The task days covered by the payment on Friday `friday`: Sunday through Thursday. */
export function periodForFriday(friday: DateStr): { start: DateStr; end: DateStr } {
  return { start: addDays(friday, -5), end: addDays(friday, -1) };
}

/** The most recent Friday on or before `d`. */
export function lastFridayOnOrBefore(d: DateStr): DateStr {
  return addDays(d, -((weekdayOf(d) - FRIDAY + 7) % 7));
}

// ---------- Tasks ----------

export interface TaskSchedule {
  id: string;
  childId: string;
  days: readonly number[];
  startDate: DateStr;
  endDate?: DateStr | null;
}

/**
 * A task counts on a date when that date is Sunday–Thursday, one of the task's weekdays, and
 * within its start/end dates. Editing a schedule ends the old task and starts a new one, so
 * past days always keep the schedule they had.
 */
export function isTaskDue(task: TaskSchedule, date: DateStr): boolean {
  if (!isTaskWeekday(date)) return false;
  if (!task.days.includes(weekdayOf(date))) return false;
  if (date < task.startDate) return false;
  if (task.endDate && date > task.endDate) return false;
  return true;
}

export const doneKey = (date: DateStr, taskId: string) => `${date}_${taskId}`;

export interface PayoutInput {
  tasks: TaskSchedule[];
  /** keys from doneKey() for tasks a parent confirmed as done */
  done: ReadonlySet<string>;
  /** dates the parent excused (sick day, holiday, vacation) */
  excused: ReadonlySet<DateStr>;
  start: DateStr;
  end: DateStr;
  maxAgorot: number;
}

export interface PayoutResult {
  /** task-days that count (scheduled minus excused) */
  expected: number;
  completed: number;
  /** task-days scheduled in the period, including excused ones */
  scheduled: number;
  amountAgorot: number;
}

/**
 * Weekly payment = max × completed ÷ expected, rounded to the nearest whole shekel (half up).
 * Excused days are removed from both sides, so they never reduce pay. If every scheduled task
 * day was excused, the child receives the full amount. No scheduled tasks at all → 0.
 */
export function computePayout(input: PayoutInput): PayoutResult {
  let scheduled = 0;
  let expected = 0;
  let completed = 0;
  for (const date of datesBetween(input.start, input.end)) {
    for (const task of input.tasks) {
      if (!isTaskDue(task, date)) continue;
      scheduled += 1;
      if (input.excused.has(date)) continue;
      expected += 1;
      if (input.done.has(doneKey(date, task.id))) completed += 1;
    }
  }
  if (expected === 0) return { expected, completed, scheduled, amountAgorot: scheduled > 0 ? input.maxAgorot : 0 };
  const shekels = Math.round(((input.maxAgorot / 100) * completed) / expected + 1e-9);
  return { expected, completed, scheduled, amountAgorot: shekels * 100 };
}

// ---------- Reminders ----------

export interface ReminderTask extends TaskSchedule {
  title: string;
  /** "HH:MM" or null for no reminder */
  reminderTime: string | null;
}

export interface PlannedReminder {
  date: DateStr;
  time: string;
  titles: string[];
}

/**
 * The tablet reminders for `days` days starting at `from`: one per date and reminder time,
 * listing the tasks due then. Never on Friday/Saturday or excused days.
 */
export function planReminders(tasks: ReminderTask[], excused: ReadonlySet<DateStr>, from: DateStr, days: number): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const date of datesBetween(from, addDays(from, days - 1))) {
    if (excused.has(date)) continue;
    const byTime = new Map<string, string[]>();
    for (const task of tasks) {
      if (!isTimeStr(task.reminderTime) || !isTaskDue(task, date)) continue;
      byTime.set(task.reminderTime, [...(byTime.get(task.reminderTime) ?? []), task.title]);
    }
    for (const time of [...byTime.keys()].sort()) out.push({ date, time, titles: byTime.get(time)! });
  }
  return out;
}
