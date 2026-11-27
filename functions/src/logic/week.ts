/**
 * Pure calendar, task and pocket-money rules shared by the Cloud Functions and the app.
 * Deliberately has NO imports so the app (Metro) and the functions (Node) can both use it.
 *
 * Dates are "YYYY-MM-DD" strings that already represent an Israel calendar day.
 * Weekdays: 0 = Sunday … 5 = Friday, 6 = Saturday.
 *
 * Pocket-money period (decision Q1): the payment on Friday F covers the task days from the
 * previous Friday (F − 7) through Thursday (F − 1). That Friday's own task counts toward the
 * next payment. Saturday never has paid tasks.
 */

export type DateStr = string;

const DAY_MS = 86_400_000;

export const TASK_WEEKDAYS = [0, 1, 2, 3, 4, 5] as const; // Sunday–Friday
export const FRIDAY = 5;
export const SATURDAY = 6;
export const DEFAULT_WEEKLY_MAX_AGOROT = 2000; // 20 ILS
export const SAD_THRESHOLD = 3;

export function isDateStr(value: unknown): value is DateStr {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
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

/** The Friday on which the task done on `d` is paid (the next Friday strictly after `d`). */
export function payoutFridayFor(d: DateStr): DateStr {
  const ahead = (FRIDAY - weekdayOf(d) + 7) % 7 || 7;
  return addDays(d, ahead);
}

/** The task days covered by the payment on Friday `friday`. */
export function periodForFriday(friday: DateStr): { start: DateStr; end: DateStr } {
  return { start: addDays(friday, -7), end: addDays(friday, -1) };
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

export function isTaskDue(task: TaskSchedule, date: DateStr): boolean {
  const wd = weekdayOf(date);
  if (wd === SATURDAY) return false;
  if (!task.days.includes(wd)) return false;
  if (date < task.startDate) return false;
  if (task.endDate && date > task.endDate) return false;
  return true;
}

export const doneKey = (date: DateStr, taskId: string) => `${date}_${taskId}`;

export interface PayoutInput {
  tasks: TaskSchedule[];
  /** keys from doneKey() for tasks a parent confirmed as done */
  done: ReadonlySet<string>;
  /** dates the parent excused (sick day, holiday, trip) */
  excused: ReadonlySet<DateStr>;
  start: DateStr;
  end: DateStr;
  maxAgorot: number;
}

export interface PayoutResult {
  expected: number;
  completed: number;
  amountAgorot: number;
}

/**
 * Weekly payment = max × completed ÷ expected, rounded to the nearest whole shekel
 * (half rounds up). Excused days are removed from both sides. No expected tasks → 0.
 */
export function computePayout(input: PayoutInput): PayoutResult {
  let expected = 0;
  let completed = 0;
  for (const date of datesBetween(input.start, input.end)) {
    if (input.excused.has(date)) continue;
    for (const task of input.tasks) {
      if (!isTaskDue(task, date)) continue;
      expected += 1;
      if (input.done.has(doneKey(date, task.id))) completed += 1;
    }
  }
  if (expected === 0) return { expected, completed, amountAgorot: 0 };
  const shekels = Math.round(((input.maxAgorot / 100) * completed) / expected + 1e-9);
  return { expected, completed, amountAgorot: shekels * 100 };
}
