import { describe, expect, it } from 'vitest';
import {
  addDays,
  computePayout,
  datesBetween,
  doneKey,
  isTaskDue,
  lastFridayOnOrBefore,
  payoutFridayFor,
  periodForFriday,
  sundayOf,
  weekdayOf,
  type TaskSchedule,
} from '../../src/logic/week.js';

// 2026-11-27 is a Friday; 2026-11-22 a Sunday; 2026-11-28 a Saturday.
const SUN_6_DAYS = [0, 1, 2, 3, 4, 5];
const arbelDishwasher: TaskSchedule = { id: 'arbel-dishwasher', childId: 'arbel', days: SUN_6_DAYS, startDate: '2026-11-01' };
const arbelPlayroom: TaskSchedule = { id: 'arbel-playroom', childId: 'arbel', days: SUN_6_DAYS, startDate: '2026-11-01' };
const naomiRooms: TaskSchedule = { id: 'naomi-rooms', childId: 'naomi', days: SUN_6_DAYS, startDate: '2026-11-01' };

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
    expect(sundayOf('2026-11-28')).toBe('2026-11-22'); // Saturday belongs to the same week
    expect(sundayOf('2026-11-29')).toBe('2026-11-29');
  });

  it('lists dates inclusively', () => {
    expect(datesBetween('2026-11-27', '2026-11-29')).toEqual(['2026-11-27', '2026-11-28', '2026-11-29']);
  });
});

describe('pay period (Friday → Thursday, paid the following Friday)', () => {
  it('pays a Thursday task on the next day, Friday', () => {
    expect(payoutFridayFor('2026-11-26')).toBe('2026-11-27');
  });

  it("pays a Friday's own task one week later", () => {
    expect(payoutFridayFor('2026-11-27')).toBe('2026-12-04');
  });

  it('pays Saturday-to-Thursday tasks on the coming Friday', () => {
    expect(payoutFridayFor('2026-11-21')).toBe('2026-11-27'); // Saturday
    expect(payoutFridayFor('2026-11-22')).toBe('2026-11-27'); // Sunday
  });

  it('covers previous Friday through Thursday', () => {
    expect(periodForFriday('2026-11-27')).toEqual({ start: '2026-11-20', end: '2026-11-26' });
  });

  it('finds the latest Friday', () => {
    expect(lastFridayOnOrBefore('2026-11-27')).toBe('2026-11-27');
    expect(lastFridayOnOrBefore('2026-11-26')).toBe('2026-11-20');
    expect(lastFridayOnOrBefore('2026-11-28')).toBe('2026-11-27');
  });
});

describe('task schedule', () => {
  it('is due Sunday–Friday, never Saturday', () => {
    expect(isTaskDue(naomiRooms, '2026-11-27')).toBe(true);
    expect(isTaskDue(naomiRooms, '2026-11-22')).toBe(true);
    expect(isTaskDue(naomiRooms, '2026-11-28')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, days: [0, 1, 2, 3, 4, 5, 6] }, '2026-11-28')).toBe(false);
  });

  it('respects start and end dates', () => {
    expect(isTaskDue({ ...naomiRooms, startDate: '2026-11-25' }, '2026-11-24')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, endDate: '2026-11-24' }, '2026-11-25')).toBe(false);
    expect(isTaskDue({ ...naomiRooms, endDate: '2026-11-24' }, '2026-11-24')).toBe(true);
  });
});

describe('computePayout', () => {
  const period = periodForFriday('2026-11-27'); // Fri 20 – Thu 26: 6 task days
  const taskDays = datesBetween(period.start, period.end).filter((d) => weekdayOf(d) !== 6);
  const all = (tasks: TaskSchedule[]) => new Set(taskDays.flatMap((d) => tasks.map((t) => doneKey(d, t.id))));

  it('expects 12 tasks for Arbel and 6 for Naomi in a full week', () => {
    const a = computePayout({ tasks: [arbelDishwasher, arbelPlayroom], done: new Set(), excused: new Set(), ...period, maxAgorot: 2000 });
    const n = computePayout({ tasks: [naomiRooms], done: new Set(), excused: new Set(), ...period, maxAgorot: 2000 });
    expect(a).toEqual({ expected: 12, completed: 0, amountAgorot: 0 });
    expect(n).toEqual({ expected: 6, completed: 0, amountAgorot: 0 });
  });

  it('pays the full 20 ILS for a complete week regardless of task count', () => {
    expect(computePayout({ tasks: [naomiRooms], done: all([naomiRooms]), excused: new Set(), ...period, maxAgorot: 2000 }).amountAgorot).toBe(2000);
    expect(
      computePayout({ tasks: [arbelDishwasher, arbelPlayroom], done: all([arbelDishwasher, arbelPlayroom]), excused: new Set(), ...period, maxAgorot: 2000 })
        .amountAgorot,
    ).toBe(2000);
  });

  it('pays proportionally, rounded to whole shekels (spec examples)', () => {
    const arbelDone = all([arbelDishwasher, arbelPlayroom]);
    arbelDone.delete(doneKey('2026-11-24', 'arbel-playroom')); // 11 / 12 → 18.33 → 18
    expect(computePayout({ tasks: [arbelDishwasher, arbelPlayroom], done: arbelDone, excused: new Set(), ...period, maxAgorot: 2000 })).toEqual({
      expected: 12,
      completed: 11,
      amountAgorot: 1800,
    });

    const naomiDone = all([naomiRooms]);
    naomiDone.delete(doneKey('2026-11-23', 'naomi-rooms')); // 5 / 6 → 16.67 → 17
    expect(computePayout({ tasks: [naomiRooms], done: naomiDone, excused: new Set(), ...period, maxAgorot: 2000 }).amountAgorot).toBe(1700);
  });

  it('removes excused days from the expected total', () => {
    const done = all([naomiRooms]);
    done.delete(doneKey('2026-11-23', 'naomi-rooms'));
    const r = computePayout({ tasks: [naomiRooms], done, excused: new Set(['2026-11-23']), ...period, maxAgorot: 2000 });
    expect(r).toEqual({ expected: 5, completed: 5, amountAgorot: 2000 });
  });

  it('rounds half up', () => {
    // 1 of 8 expected with a 20 ILS max = 2.5 → 3
    const twoDays: TaskSchedule = { ...naomiRooms, days: [0, 1, 2, 3] };
    const tasks = [twoDays, { ...twoDays, id: 'second' }];
    const done = new Set([doneKey('2026-11-22', 'naomi-rooms')]);
    expect(computePayout({ tasks, done, excused: new Set(), ...period, maxAgorot: 2000 })).toEqual({ expected: 8, completed: 1, amountAgorot: 300 });
  });

  it('ignores done marks on days without that task, and pays 0 when nothing was expected', () => {
    const done = new Set([doneKey('2026-11-21', 'naomi-rooms')]); // Saturday
    expect(computePayout({ tasks: [naomiRooms], done, excused: new Set(taskDays), ...period, maxAgorot: 2000 })).toEqual({
      expected: 0,
      completed: 0,
      amountAgorot: 0,
    });
  });

  it('only counts days after a task started', () => {
    const late = { ...naomiRooms, startDate: '2026-11-25' }; // Wed + Thu only
    expect(computePayout({ tasks: [late], done: new Set([doneKey('2026-11-25', 'naomi-rooms')]), excused: new Set(), ...period, maxAgorot: 2000 })).toEqual({
      expected: 2,
      completed: 1,
      amountAgorot: 1000,
    });
  });
});
