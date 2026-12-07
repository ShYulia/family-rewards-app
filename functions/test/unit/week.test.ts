import { describe, expect, it } from 'vitest';
import {
  addDays,
  computePayout,
  deleteEndDate,
  datesBetween,
  dayValue,
  earningsFridayFor,
  doneKey,
  isTaskDue,
  isTimeStr,
  lastFridayOnOrBefore,
  payoutFridayFor,
  periodForFriday,
  planReminders,
  sundayOf,
  weekdayOf,
  type ReminderTask,
  type TaskSchedule,
} from '../../src/logic/week.js';

// 2026-11-22 Sunday … 2026-11-26 Thursday, 2026-11-27 Friday, 2026-11-28 Saturday.
const SUN_THU = [0, 1, 2, 3, 4];
const arbelDishwasher: TaskSchedule = { id: 'arbel-dishwasher', childId: 'arbel', days: SUN_THU, startDate: '2026-11-01' };
const arbelPlayroom: TaskSchedule = { id: 'arbel-playroom', childId: 'arbel', days: SUN_THU, startDate: '2026-11-01' };
const naomiRooms: TaskSchedule = { id: 'naomi-rooms', childId: 'naomi', days: SUN_THU, startDate: '2026-11-01' };
const WEEK = ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'];

describe('dates', () => {
  it('knows weekdays', () => {
    expect(weekdayOf('2026-11-27')).toBe(5);
    expect(weekdayOf('2026-11-22')).toBe(0);
    expect(weekdayOf('2026-11-28')).toBe(6);
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('finds the Sunday that starts the week', () => {
    expect(sundayOf('2026-11-22')).toBe('2026-11-22');
    expect(sundayOf('2026-11-27')).toBe('2026-11-22');
    expect(sundayOf('2026-11-28')).toBe('2026-11-22');
    expect(sundayOf('2026-11-29')).toBe('2026-11-29');
  });

  it('lists dates inclusively and validates times', () => {
    expect(datesBetween('2026-11-27', '2026-11-29')).toEqual(['2026-11-27', '2026-11-28', '2026-11-29']);
    expect(isTimeStr('19:30')).toBe(true);
    expect(isTimeStr('7:30')).toBe(false);
    expect(isTimeStr('24:00')).toBe(false);
  });
});

describe('pay period (Sunday–Thursday, paid on Friday)', () => {
  it('pays this week’s Sunday–Thursday tasks on Friday', () => {
    expect(payoutFridayFor('2026-11-22')).toBe('2026-11-27');
    expect(payoutFridayFor('2026-11-26')).toBe('2026-11-27');
    expect(periodForFriday('2026-11-27')).toEqual({ start: '2026-11-22', end: '2026-11-26' });
  });

  it('finds the latest Friday', () => {
    expect(lastFridayOnOrBefore('2026-11-27')).toBe('2026-11-27');
    expect(lastFridayOnOrBefore('2026-11-26')).toBe('2026-11-20');
    expect(lastFridayOnOrBefore('2026-11-28')).toBe('2026-11-27');
  });
});

describe('task schedule', () => {
  it('is due Sunday–Thursday, never on Friday or Saturday', () => {
    for (const d of WEEK) expect(isTaskDue(naomiRooms, d)).toBe(true);
    expect(isTaskDue(naomiRooms, '2026-11-27')).toBe(false);
    expect(isTaskDue(naomiRooms, '2026-11-28')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, days: [0, 1, 2, 3, 4, 5, 6] }, '2026-11-27')).toBe(false);
  });

  it('respects its own weekdays and start/end dates (edits never change the past)', () => {
    expect(isTaskDue({ ...naomiRooms, days: [0, 2] }, '2026-11-23')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, startDate: '2026-11-25' }, '2026-11-24')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, endDate: '2026-11-24' }, '2026-11-25')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, endDate: '2026-11-24' }, '2026-11-24')).toBe(true);
  });
});

describe('computePayout (4 ₪ per fully completed day)', () => {
  const period = periodForFriday('2026-11-27');
  const both = [arbelDishwasher, arbelPlayroom];
  const doneOn = (days: string[], tasks: TaskSchedule[]) => new Set(days.flatMap((d) => tasks.map((t) => doneKey(d, t.id))));
  const pay = (tasks: TaskSchedule[], done: Set<string>, excused: string[] = []) =>
    computePayout({ tasks, done, excused: new Set(excused), ...period, maxAgorot: 2000 });

  it('is worth 4 ₪ a day with a 20 ₪ weekly maximum', () => {
    expect(dayValue(2000)).toBe(400);
  });

  it('accumulates 4, 8, 12, 16, 20 ₪ as each day is completed (the family’s example)', () => {
    const totals = WEEK.map((_, i) => pay([naomiRooms], doneOn(WEEK.slice(0, i + 1), [naomiRooms])).amountAgorot);
    expect(totals).toEqual([400, 800, 1200, 1600, 2000]);
  });

  it('needs every chore of a day done; more chores never raise the daily value', () => {
    const r = pay(both, doneOn(WEEK, both));
    expect(r).toMatchObject({ scheduledDays: 5, completedDays: 5, amountAgorot: 2000 });
    const partial = doneOn(WEEK, both);
    partial.delete(doneKey('2026-11-24', 'arbel-playroom')); // Tuesday only half done → 0 for that day
    expect(pay(both, partial)).toMatchObject({ completedDays: 4, amountAgorot: 1600 });
    const tuesday = pay(both, partial).days.find((d) => d.date === '2026-11-24');
    expect(tuesday).toEqual({ date: '2026-11-24', chores: 2, done: 1, excused: false, earned: false });
  });

  it('counts excused days as earned, so they never reduce pay', () => {
    expect(pay([naomiRooms], doneOn(['2026-11-22', '2026-11-24'], [naomiRooms]), ['2026-11-23'])).toMatchObject({
      completedDays: 2,
      excusedDays: 1,
      amountAgorot: 1200,
    });
  });

  it('pays the full 20 ₪ when the entire week is excused', () => {
    expect(pay([naomiRooms], new Set(), WEEK)).toMatchObject({ scheduledDays: 5, excusedDays: 5, amountAgorot: 2000 });
  });

  it('earns nothing on days without chores, even if excused', () => {
    const sunTue = { ...naomiRooms, days: [0, 2] };
    expect(pay([sunTue], doneOn(WEEK, [sunTue]), ['2026-11-23'])).toMatchObject({ scheduledDays: 2, completedDays: 2, excusedDays: 0, amountAgorot: 800 });
    expect(pay([{ ...naomiRooms, startDate: '2026-12-01' }], new Set())).toMatchObject({ scheduledDays: 0, amountAgorot: 0 });
  });

  it('ignores Friday/Saturday marks and days outside a chore’s dates (edits never change the past)', () => {
    const oldVersion = { ...naomiRooms, endDate: '2026-11-24' };
    const newVersion: TaskSchedule = { ...naomiRooms, id: 'v2', days: [4], startDate: '2026-11-25' };
    const done = doneOn(['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-27'], [oldVersion]);
    done.add(doneKey('2026-11-26', 'v2'));
    // Sun–Tue (old version) + Thu (new version) = 4 days; Wednesday has no chore
    expect(pay([oldVersion, newVersion], done)).toMatchObject({ scheduledDays: 4, completedDays: 4, amountAgorot: 1600 });
  });
});

describe('earningsFridayFor (which week the app calls "this week")', () => {
  it('Sunday–Thursday: this week’s Friday', () => {
    expect(earningsFridayFor('2026-11-22', '')).toBe('2026-11-27');
    expect(earningsFridayFor('2026-11-26', '2026-11-19')).toBe('2026-11-27');
  });

  it('Friday/Saturday: the week just ended until it is paid, then next week', () => {
    expect(earningsFridayFor('2026-11-27', '2026-11-19')).toBe('2026-11-27');
    expect(earningsFridayFor('2026-11-27', '2026-11-26')).toBe('2026-12-04');
    expect(earningsFridayFor('2026-11-28', '2026-11-26')).toBe('2026-12-04');
    expect(earningsFridayFor('2026-11-28', '2026-11-19')).toBe('2026-11-27');
  });
});

describe('planReminders', () => {
  const playroom: ReminderTask = { ...arbelPlayroom, title: 'חדר משחקים', reminderTime: '19:30' };
  const dishwasher: ReminderTask = { ...arbelDishwasher, title: 'מדיח', reminderTime: null };

  it('reminds Sunday–Thursday only, skipping tasks without a reminder', () => {
    const plan = planReminders([playroom, dishwasher], new Set(), '2026-11-22', 7);
    expect(plan.map((r) => r.date)).toEqual(WEEK);
    expect(plan[0]).toEqual({ date: '2026-11-22', time: '19:30', titles: ['חדר משחקים'] });
  });

  it('skips excused days', () => {
    const plan = planReminders([playroom], new Set(['2026-11-23', '2026-11-24']), '2026-11-22', 7);
    expect(plan.map((r) => r.date)).toEqual(['2026-11-22', '2026-11-25', '2026-11-26']);
  });

  it('groups tasks by time and sorts times', () => {
    const early = { ...dishwasher, reminderTime: '16:00' };
    const second = { ...playroom, id: 'x', title: 'שני' };
    const plan = planReminders([playroom, early, second], new Set(), '2026-11-22', 1);
    expect(plan).toEqual([
      { date: '2026-11-22', time: '16:00', titles: ['מדיח'] },
      { date: '2026-11-22', time: '19:30', titles: ['חדר משחקים', 'שני'] },
    ]);
  });

  it('follows schedule edits: an ended task stops, a new version starts', () => {
    const oldVersion = { ...playroom, endDate: '2026-11-23' };
    const newVersion = { ...playroom, id: 'v2', days: [2], startDate: '2026-11-24', reminderTime: '20:00' };
    const plan = planReminders([oldVersion, newVersion], new Set(), '2026-11-22', 5);
    expect(plan.map((r) => `${r.date} ${r.time}`)).toEqual(['2026-11-22 19:30', '2026-11-23 19:30', '2026-11-24 20:00']);
  });
});

describe('deleteEndDate', () => {
  it('ends a deleted chore yesterday, so it is gone from today on', () => {
    expect(deleteEndDate('2026-12-08', '2026-12-03')).toBe('2026-12-07');
    expect(deleteEndDate('2026-12-08', '')).toBe('2026-12-07');
  });

  it('never ends it inside a paid week', () => {
    // Friday morning after the payout: yesterday (Thursday) is already paid.
    expect(deleteEndDate('2026-12-11', '2026-12-10')).toBe('2026-12-11');
  });
});
