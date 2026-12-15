/**
 * Pure calendar, task and pocket-money rules shared by the Cloud Functions and the app.
 * Deliberately has NO imports so the app (Metro) and the functions (Node) can both use it.
 *
 * Dates are "YYYY-MM-DD" strings that already represent an Israel calendar day.
 * Weekdays: 0 = Sunday … 4 = Thursday, 5 = Friday, 6 = Saturday.
 *
 * Household tasks run Sunday–Thursday only. Friday and Saturday are days off (no tasks, no
 * reminders); hearts and sad faces work every day. Each day is worth 4 ₪ (a fifth of the weekly
 * 20 ₪), split evenly among that day's chores, so every completed chore earns its share.
 * Since D99 the server credits each share to the balance as soon as a parent confirms the chore
 * (and takes it back if the mark is removed). Friday morning only locks the past week; it no
 * longer pays anything. Before D99, Friday F paid Sunday (F − 5) through Thursday (F − 1).
 */

export type DateStr = string;

const DAY_MS = 86_400_000;

export const TASK_WEEKDAYS = [0, 1, 2, 3, 4] as const; // Sunday–Thursday
export const FRIDAY = 5;
export const SATURDAY = 6;
export const DEFAULT_WEEKLY_MAX_AGOROT = 2000; // 20 ILS
export const SAD_THRESHOLD = 3;

/**
 * Behaviour warnings (D83): how many of the three warning marks to fill for a week, from the
 * week's count and its consequences that are not cancelled (`sadWeeks`). The marks show progress
 * toward the next tablet-free day. While the count sits exactly on a group of three that already
 * made a day due, all three stay filled, so the child sees why; the next warning starts a new
 * row (4 → 1 mark). A completed day keeps using up its group (D65), so it never shows as empty.
 */
export function warningMarks(count: number, consequencesActive: number, threshold = SAD_THRESHOLD): number {
  if (count <= 0) return 0;
  const usedGroups = Math.max(0, count > threshold * consequencesActive ? consequencesActive : consequencesActive - 1);
  return Math.max(0, Math.min(threshold, count - threshold * usedGroups));
}

/** A child's reminder week as the server keeps it (`sadWeeks`); `open` is missing on weeks from before D85. */
export interface ReminderWeek {
  count: number;
  consequencesActive: number;
  open?: number;
  pendingActive?: number;
}

/**
 * How many of the three marks to fill (D85, D86): the reminders that count toward the next
 * tablet-free day; while none do and a day of this week is still to come, that day's reminders
 * that weren't put right. Resolved and cleared reminders never fill a mark. Weeks the server
 * hasn't recalculated since the update fall back to `warningMarks`.
 */
export function reminderMarks(week: ReminderWeek, threshold = SAD_THRESHOLD): number {
  if (typeof week.open !== 'number') return warningMarks(week.count, week.consequencesActive, threshold);
  const marks = week.open > 0 ? week.open : (week.pendingActive ?? 0);
  return Math.max(0, Math.min(threshold, marks));
}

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
  /** list position; decides which chores get the leftover agorot when a day doesn't divide evenly */
  order?: number;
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

/**
 * The last day a deleted chore still counts: yesterday, so it disappears from today on. Days in a
 * week that is already paid stay as they are (never earlier than the day after paidThrough).
 */
export function deleteEndDate(today: DateStr, paidThrough: DateStr): DateStr {
  const yesterday = addDays(today, -1);
  if (!paidThrough) return yesterday;
  const firstOpen = addDays(paidThrough, 1);
  return yesterday >= firstOpen ? yesterday : firstOpen;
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
  /** weekly maximum; each of the 5 task days is worth maxAgorot / 5 (20 ₪ → 4 ₪) */
  maxAgorot: number;
  /**
   * Days whose allocation the server has already fixed (D99, `dayCredits`). On those days the
   * stored value and shares are used instead of today's chore list and settings, so the app shows
   * exactly what was credited.
   */
  plans?: ReadonlyMap<DateStr, DayPlan>;
}

export interface DayEarning {
  date: DateStr;
  /** chores scheduled for that day (0 → the day can't earn anything) */
  chores: number;
  /** chores confirmed as done */
  done: number;
  excused: boolean;
  /** true when every scheduled chore is done, or the day is excused */
  earned: boolean;
  /** money earned that day, in agorot (the full day value when excused) */
  earnedAgorot: number;
  /** each due chore's share of the day value, in agorot (task id → agorot) */
  shares: Record<string, number>;
}

export interface PayoutResult {
  days: DayEarning[];
  /** task days in the period that had at least one chore scheduled */
  scheduledDays: number;
  /** days on which all chores were done (not counting excused days) */
  completedDays: number;
  /** days earned because they were excused */
  excusedDays: number;
  /** chores scheduled / done on days that were not excused */
  choresScheduled: number;
  choresDone: number;
  amountAgorot: number;
}

/** What one fully completed (or excused) day is worth: a fifth of the weekly maximum, in whole agorot. */
export function dayValue(maxAgorot: number): number {
  return Math.floor(maxAgorot / TASK_WEEKDAYS.length);
}

/** Stable order of a day's chores: list order, then id. Client and server must agree on it. */
function byListOrder(a: TaskSchedule, b: TaskSchedule): number {
  return (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Splits a day's value among its chores in whole agorot (decision D80). When it doesn't divide
 * evenly, the first chores in list order get one agora more, so the shares always add up to
 * exactly the day value (3 chores: 1.34 + 1.33 + 1.33 = 4 ₪).
 */
export function choreShares(value: number, due: readonly TaskSchedule[]): Record<string, number> {
  const shares: Record<string, number> = {};
  if (due.length === 0) return shares;
  const base = Math.floor(value / due.length);
  const extra = value - base * due.length;
  [...due].sort(byListOrder).forEach((task, i) => {
    shares[task.id] = base + (i < extra ? 1 : 0);
  });
  return shares;
}

/** The chores due on `date` with their share of the day, in list order. */
export function dayChoreValues(tasks: readonly TaskSchedule[], date: DateStr, maxAgorot: number): Record<string, number> {
  return choreShares(dayValue(maxAgorot), tasks.filter((task) => isTaskDue(task, date)));
}

/**
 * Daily earnings (decision D80, replacing D75's all-or-nothing day): each Sunday–Thursday day with
 * chores is worth maxAgorot / 5 (4 ₪), divided evenly among that day's chores; every chore a
 * parent confirms as done earns its share. So a day never earns more than 4 ₪ and a week never
 * more than 20 ₪, however many chores there are. Excused days earn the full day value, so they
 * never reduce pay and a fully excused week pays the full amount. Days with no chores earn nothing.
 */
export function computePayout(input: PayoutInput): PayoutResult {
  const value = dayValue(input.maxAgorot);
  const days: DayEarning[] = [];
  let scheduledDays = 0;
  let completedDays = 0;
  let excusedDays = 0;
  let choresScheduled = 0;
  let choresDone = 0;
  let amountAgorot = 0;
  for (const date of datesBetween(input.start, input.end)) {
    const plan = input.plans?.get(date) ?? { value, shares: choreShares(value, input.tasks.filter((task) => isTaskDue(task, date))) };
    const ids = Object.keys(plan.shares);
    if (ids.length === 0) continue;
    scheduledDays += 1;
    const doneIds = ids.filter((id) => input.done.has(doneKey(date, id)));
    const excused = input.excused.has(date);
    const earnedAgorot = dayCredit(plan, (id) => input.done.has(doneKey(date, id)), excused).total;
    const earned = excused || doneIds.length === ids.length;
    if (excused) excusedDays += 1;
    else {
      if (earned) completedDays += 1;
      choresScheduled += ids.length;
      choresDone += doneIds.length;
    }
    amountAgorot += earnedAgorot;
    days.push({ date, chores: ids.length, done: doneIds.length, excused, earned, earnedAgorot, shares: plan.shares });
  }
  return { days, scheduledDays, completedDays, excusedDays, choresScheduled, choresDone, amountAgorot };
}

/**
 * The Friday whose earnings the app shows as "this week" on `today`:
 * Sunday–Thursday → this week's Friday. Friday/Saturday → this week's Friday until it has been
 * paid (paidThrough reached Thursday), then next week's.
 */
export function earningsFridayFor(today: DateStr, paidThrough: DateStr): DateStr {
  if (isTaskWeekday(today)) return payoutFridayFor(today);
  const friday = lastFridayOnOrBefore(today);
  return periodForFriday(friday).end <= paidThrough ? addDays(friday, 7) : friday;
}

// ---------- Instant credit (D99) ----------

/**
 * How one task day's money is divided: the day value and each chore's share (task id → agorot).
 * The server fixes ("freezes") it the first time it looks at the day — normally just after midnight
 * — and never recalculates it, so a change made during the day (a reordered list, another
 * setting) only affects later days and never reduces money already earned.
 */
export interface DayPlan {
  value: number;
  shares: Record<string, number>;
}

export function planForDay(tasks: readonly TaskSchedule[], date: DateStr, maxAgorot: number): DayPlan {
  const value = dayValue(maxAgorot);
  return { value, shares: choreShares(value, tasks.filter((task) => isTaskDue(task, date))) };
}

/** What a day has earned: each done chore's share, plus, when excused, the rest of the day value. */
export interface DayCreditState {
  excused: boolean;
  /** task id → agorot credited for that chore (done chores only) */
  tasks: Record<string, number>;
  /** excused days: day value minus the done chores' shares */
  excusedTopUp: number;
  total: number;
}

export const NO_CREDIT: DayCreditState = { excused: false, tasks: {}, excusedTopUp: 0, total: 0 };

/**
 * A day's target credit from its fixed plan. Only chores in the plan count. Excused days earn the
 * full day value (as since D75), and days without chores earn nothing (also when excused).
 */
export function dayCredit(plan: DayPlan, isDone: (taskId: string) => boolean, excused: boolean): DayCreditState {
  const ids = Object.keys(plan.shares);
  if (ids.length === 0) return { ...NO_CREDIT, excused };
  const tasks: Record<string, number> = {};
  let sum = 0;
  for (const id of ids) {
    if (!isDone(id)) continue;
    tasks[id] = plan.shares[id];
    sum += plan.shares[id];
  }
  const excusedTopUp = excused ? Math.max(0, plan.value - sum) : 0;
  return { excused, tasks, excusedTopUp, total: sum + excusedTopUp };
}

/** One line in the money history: a chore's share (+ or −), or an excused day's change. */
export interface CreditChange {
  kind: 'chore' | 'excused';
  /** chore lines only */
  taskId: string | null;
  delta: number;
}

/**
 * The history lines that take a day from what was credited to what it should be. While the day
 * stays excused nothing changes (its value is fixed). Excusing or un-excusing a day is one line
 * for the whole difference. Otherwise each chore whose credit changed gets its own line.
 * The lines always add up to `next.total - prev.total`.
 */
export function creditChanges(prev: DayCreditState, next: DayCreditState): CreditChange[] {
  const diff = next.total - prev.total;
  if (prev.excused || next.excused) return diff === 0 ? [] : [{ kind: 'excused', taskId: null, delta: diff }];
  const ids = [...new Set([...Object.keys(prev.tasks), ...Object.keys(next.tasks)])].sort();
  const out: CreditChange[] = [];
  for (const id of ids) {
    const delta = (next.tasks[id] ?? 0) - (prev.tasks[id] ?? 0);
    if (delta !== 0) out.push({ kind: 'chore', taskId: id, delta });
  }
  const rest = diff - out.reduce((sum, c) => sum + c.delta, 0);
  if (rest !== 0) out.push({ kind: 'excused', taskId: null, delta: rest }); // an old excused top-up going away
  return out;
}

/**
 * What has actually been credited of a week's result by `today` (D99): days still to come don't
 * count yet — an excused future day is credited when it arrives.
 */
export function creditedSoFar(result: PayoutResult, today: DateStr): number {
  return result.days.reduce((sum, day) => (day.date <= today ? sum + day.earnedAgorot : sum), 0);
}

/** The Thursday up to which Friday morning has locked the days (the latest Friday on or before `today`). */
export function lockedThroughOn(today: DateStr): DateStr {
  return periodForFriday(lastFridayOnOrBefore(today)).end;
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

/**
 * The last day a chore still counts when a parent removes it (D94): **today**, so today's
 * checkmark and money stay and it disappears from tomorrow. A chore that hasn't started yet is
 * simply cancelled (it ends before it starts), never earlier than the first unpaid day.
 */
export function removalEndDate(startDate: DateStr, today: DateStr, paidThrough: DateStr): DateStr {
  if (startDate > today) return deleteEndDate(today, paidThrough);
  return today;
}

// ---------- One-time tasks (D94) ----------

/**
 * A one-time task (משימה חד-פעמית): unpaid, kept in its own collection, so it can never take part
 * in the allowance. It belongs to its date and, until a parent marks it done, moves forward to
 * every next day (Friday and Saturday included). Removing it marks it removed (never deleted).
 */
export interface OneTimeItem {
  id: string;
  childId: string;
  date: DateStr;
  done: boolean;
  /** the day it was marked done */
  doneDate: DateStr | null;
  deleted: boolean;
}

/**
 * The one-time tasks to show on `day` (with today = `today`): its own date's tasks, the ones marked
 * done that day, and on today also every earlier task that is still open (carried forward).
 */
export function oneTimeForDay<T extends OneTimeItem>(tasks: readonly T[], day: DateStr, today: DateStr): T[] {
  return tasks
    .filter((task) => {
      if (task.deleted) return false;
      if (task.done) return task.doneDate ? task.doneDate === day : task.date === day;
      if (task.date === day) return true;
      return day === today && task.date < today;
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
}

/** True when an open one-time task is shown on a later day than its own (it carried forward). */
export function isCarriedForward(task: OneTimeItem, day: DateStr): boolean {
  return !task.done && task.date < day;
}
