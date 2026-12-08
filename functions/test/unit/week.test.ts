import { describe, expect, it } from 'vitest';
import {
  addDays,
  choreShares,
  computePayout,
  dayChoreValues,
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
  reminderMarks,
  warningMarks,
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

describe('computePayout (4 ₪ a day, split among that day’s chores)', () => {
  const period = periodForFriday('2026-11-27');
  const both = [arbelDishwasher, arbelPlayroom];
  const doneOn = (days: string[], tasks: TaskSchedule[]) => new Set(days.flatMap((d) => tasks.map((t) => doneKey(d, t.id))));
  const pay = (tasks: TaskSchedule[], done: Set<string>, excused: string[] = []) =>
    computePayout({ tasks, done, excused: new Set(excused), ...period, maxAgorot: 2000 });
  const chore = (id: string, order: number): TaskSchedule => ({ id, childId: 'naomi', days: SUN_THU, startDate: '2026-11-01', order });

  it('is worth 4 ₪ a day with a 20 ₪ weekly maximum', () => {
    expect(dayValue(2000)).toBe(400);
  });

  it('splits the day evenly: 1 chore 4 ₪, 2 chores 2 ₪, 4 chores 1 ₪', () => {
    expect(choreShares(400, [chore('a', 0)])).toEqual({ a: 400 });
    expect(choreShares(400, [chore('a', 0), chore('b', 1)])).toEqual({ a: 200, b: 200 });
    expect(choreShares(400, [0, 1, 2, 3].map((i) => chore(`c${i}`, i)))).toEqual({ c0: 100, c1: 100, c2: 100, c3: 100 });
  });

  it('rounds in whole agorot and always adds up to exactly 4 ₪ (extra agorot go to the first chores)', () => {
    expect(choreShares(400, [chore('b', 1), chore('a', 0), chore('c', 2)])).toEqual({ a: 134, b: 133, c: 133 });
    for (let n = 1; n <= 12; n += 1) {
      const shares = Object.values(choreShares(400, Array.from({ length: n }, (_, i) => chore(`t${i}`, i))));
      expect(shares.reduce((x, y) => x + y, 0)).toBe(400);
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
    }
    // ties in order are broken by id, so phone and server always agree
    expect(choreShares(400, [chore('z', 0), chore('m', 0), chore('a', 0)])).toEqual({ a: 134, m: 133, z: 133 });
  });

  it('accumulates 4, 8, 12, 16, 20 ₪ with one chore a day (the family’s example)', () => {
    const totals = WEEK.map((_, i) => pay([naomiRooms], doneOn(WEEK.slice(0, i + 1), [naomiRooms])).amountAgorot);
    expect(totals).toEqual([400, 800, 1200, 1600, 2000]);
  });

  it('pays each completed chore its share; more chores never raise the daily value', () => {
    const r = pay(both, doneOn(WEEK, both));
    expect(r).toMatchObject({ scheduledDays: 5, completedDays: 5, choresScheduled: 10, choresDone: 10, amountAgorot: 2000 });
    const partial = doneOn(WEEK, both);
    partial.delete(doneKey('2026-11-24', 'arbel-playroom')); // Tuesday half done → 2 ₪ that day
    expect(pay(both, partial)).toMatchObject({ completedDays: 4, choresDone: 9, amountAgorot: 1800 });
    const tuesday = pay(both, partial).days.find((d) => d.date === '2026-11-24');
    expect(tuesday).toMatchObject({ chores: 2, done: 1, excused: false, earned: false, earnedAgorot: 200 });
  });

  it('a 3-chore day: one done = 1.34 ₪, all done = exactly 4 ₪, week capped at 20 ₪', () => {
    const three = [chore('a', 0), chore('b', 1), chore('c', 2)];
    expect(pay(three, doneOn(['2026-11-22'], [three[0]])).amountAgorot).toBe(134);
    expect(pay(three, doneOn(['2026-11-22'], [three[2]])).amountAgorot).toBe(133);
    expect(pay(three, doneOn(WEEK, three)).amountAgorot).toBe(2000);
  });

  it('counts excused days as a full 4 ₪, so they never reduce pay', () => {
    expect(pay(both, doneOn(['2026-11-22'], both), ['2026-11-23'])).toMatchObject({
      completedDays: 1,
      excusedDays: 1,
      choresScheduled: 8, // the excused day's chores aren't counted
      amountAgorot: 800,
    });
    // an excused day pays 4 ₪ even if some chores were also ticked
    expect(pay(both, doneOn(['2026-11-23'], [arbelDishwasher]), ['2026-11-23']).amountAgorot).toBe(400);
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

  it('adding a chore later re-divides only the days from its start', () => {
    const extra: TaskSchedule = { ...naomiRooms, id: 'extra', startDate: '2026-11-25', order: 1 };
    const done = doneOn(WEEK, [naomiRooms]); // only the original chore ticked all week
    // Sun–Tue: 4 ₪ each (one chore); Wed–Thu: 2 ₪ each (half of two)
    expect(pay([naomiRooms, extra], done).amountAgorot).toBe(1200 + 400);
    expect(dayChoreValues([naomiRooms, extra], '2026-11-24', 2000)).toEqual({ 'naomi-rooms': 400 });
    expect(dayChoreValues([naomiRooms, extra], '2026-11-25', 2000)).toEqual({ 'naomi-rooms': 200, extra: 200 });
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

describe('warningMarks (the three marks on the tablet, D83)', () => {
  it('fills one mark per warning up to three', () => {
    expect(warningMarks(0, 0)).toBe(0);
    expect(warningMarks(1, 0)).toBe(1);
    expect(warningMarks(2, 0)).toBe(2);
    expect(warningMarks(3, 1)).toBe(3);
  });

  it('keeps three filled while a day is due, then starts a new row with the 4th', () => {
    expect(warningMarks(4, 1)).toBe(1);
    expect(warningMarks(5, 1)).toBe(2);
    expect(warningMarks(6, 2)).toBe(3);
    expect(warningMarks(7, 2)).toBe(1);
  });

  it('follows corrections: a removal that cancels the day shows two again', () => {
    expect(warningMarks(2, 0)).toBe(2);
    expect(warningMarks(3, 0)).toBe(3);
  });

  it('a completed day keeps its group of three (D65), so the marks never jump backwards oddly', () => {
    // 3 warnings, day completed, one warning removed: 2 remain and the next day comes at 6.
    expect(warningMarks(2, 1)).toBe(2);
    expect(warningMarks(3, 1)).toBe(3);
    expect(warningMarks(4, 1)).toBe(1);
  });

  it('never goes below zero or above three', () => {
    expect(warningMarks(-1, 0)).toBe(0);
    expect(warningMarks(9, 0)).toBe(3);
    // impossible state (three days from one warning): still within 0–3
    expect(warningMarks(1, 3)).toBeGreaterThanOrEqual(0);
  });
});

describe('reminderMarks (D85, D86)', () => {
  it('shows the reminders that count toward the next day', () => {
    expect(reminderMarks({ count: 0, consequencesActive: 0, open: 0, pendingActive: 0 })).toBe(0);
    expect(reminderMarks({ count: 2, consequencesActive: 0, open: 2, pendingActive: 0 })).toBe(2);
  });

  it('while a day is still to come, shows its reminders that were not put right', () => {
    expect(reminderMarks({ count: 3, consequencesActive: 1, open: 0, pendingActive: 3 })).toBe(3);
    expect(reminderMarks({ count: 2, consequencesActive: 1, open: 0, pendingActive: 2 })).toBe(2);
  });

  it('a new reminder after the day starts a new row', () => {
    expect(reminderMarks({ count: 4, consequencesActive: 1, open: 1, pendingActive: 3 })).toBe(1);
  });

  it('a fresh start after the day: empty', () => {
    expect(reminderMarks({ count: 0, consequencesActive: 1, open: 0, pendingActive: 0 })).toBe(0);
  });

  it('weeks not yet recalculated use the older rule', () => {
    expect(reminderMarks({ count: 4, consequencesActive: 1 })).toBe(1);
    expect(reminderMarks({ count: 3, consequencesActive: 1 })).toBe(3);
  });
});
