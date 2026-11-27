import { describe, expect, it } from 'vitest';
import {
  addDays,
  computePayout,
  datesBetween,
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

describe('computePayout', () => {
  const period = periodForFriday('2026-11-27');
  const all = (tasks: TaskSchedule[]) => new Set(WEEK.flatMap((d) => tasks.map((t) => doneKey(d, t.id))));
  const pay = (tasks: TaskSchedule[], done: Set<string>, excused: string[] = []) =>
    computePayout({ tasks, done, excused: new Set(excused), ...period, maxAgorot: 2000 });

  it('expects 10 tasks for Arbel and 5 for Naomi in a full week', () => {
    expect(pay([arbelDishwasher, arbelPlayroom], new Set())).toEqual({ expected: 10, completed: 0, scheduled: 10, amountAgorot: 0 });
    expect(pay([naomiRooms], new Set())).toEqual({ expected: 5, completed: 0, scheduled: 5, amountAgorot: 0 });
  });

  it('pays the full 20 ILS for a complete week regardless of task count', () => {
    expect(pay([naomiRooms], all([naomiRooms])).amountAgorot).toBe(2000);
    expect(pay([arbelDishwasher, arbelPlayroom], all([arbelDishwasher, arbelPlayroom])).amountAgorot).toBe(2000);
  });

  it('pays proportionally, rounded to whole shekels', () => {
    const arbel = all([arbelDishwasher, arbelPlayroom]);
    arbel.delete(doneKey('2026-11-24', 'arbel-playroom')); // 9 / 10 → 18
    expect(pay([arbelDishwasher, arbelPlayroom], arbel)).toMatchObject({ expected: 10, completed: 9, amountAgorot: 1800 });
    const naomi = all([naomiRooms]);
    naomi.delete(doneKey('2026-11-23', 'naomi-rooms')); // 4 / 5 → 16
    expect(pay([naomiRooms], naomi)).toMatchObject({ expected: 5, completed: 4, amountAgorot: 1600 });
  });

  it('removes excused days so they never reduce pay', () => {
    const done = all([naomiRooms]);
    done.delete(doneKey('2026-11-23', 'naomi-rooms'));
    expect(pay([naomiRooms], done, ['2026-11-23'])).toEqual({ expected: 4, completed: 4, scheduled: 5, amountAgorot: 2000 });
  });

  it('pays the full amount when the entire week is excused', () => {
    expect(pay([naomiRooms], new Set(), WEEK)).toEqual({ expected: 0, completed: 0, scheduled: 5, amountAgorot: 2000 });
  });

  it('pays nothing when no tasks were scheduled at all', () => {
    expect(pay([{ ...naomiRooms, startDate: '2026-12-01' }], new Set())).toEqual({ expected: 0, completed: 0, scheduled: 0, amountAgorot: 0 });
  });

  it('rounds half up', () => {
    // 1 of 8 expected with a 20 ILS max = 2.5 → 3
    const fourDays: TaskSchedule = { ...naomiRooms, days: [0, 1, 2, 3] };
    const tasks = [fourDays, { ...fourDays, id: 'second' }];
    expect(pay(tasks, new Set([doneKey('2026-11-22', 'naomi-rooms')]))).toMatchObject({ expected: 8, completed: 1, amountAgorot: 300 });
  });

  it('ignores done marks on Friday/Saturday and days outside the task’s dates', () => {
    const late = { ...naomiRooms, startDate: '2026-11-25' }; // Wed + Thu only
    const done = new Set([doneKey('2026-11-25', 'naomi-rooms'), doneKey('2026-11-27', 'naomi-rooms'), doneKey('2026-11-22', 'naomi-rooms')]);
    expect(pay([late], done)).toMatchObject({ expected: 2, completed: 1, amountAgorot: 1000 });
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
