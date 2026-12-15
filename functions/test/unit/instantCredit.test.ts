/** Pure rules for instant allowance credit (D99): fixed day plans, a day's credit and the history lines. */
import { describe, expect, it } from 'vitest';
import {
  computePayout,
  creditChanges,
  creditedSoFar,
  dayCredit,
  doneKey,
  lockedThroughOn,
  NO_CREDIT,
  planForDay,
  type DayPlan,
  type TaskSchedule,
} from '../../src/logic/week.js';

const ALL = [0, 1, 2, 3, 4];
const task = (id: string, order: number, extra: Partial<TaskSchedule> = {}): TaskSchedule => ({ id, childId: 'arbel', days: ALL, startDate: '2026-11-01', endDate: null, order, ...extra });
const TWO = [task('dishes', 0), task('playroom', 1)];
const TUE = '2026-12-15';

describe('planForDay', () => {
  it('splits the 4 ₪ day among the chores due that day', () => {
    expect(planForDay(TWO, TUE, 2000)).toEqual({ value: 400, shares: { dishes: 200, playroom: 200 } });
    expect(planForDay([...TWO, task('extra', 2)], TUE, 2000).shares).toEqual({ dishes: 134, playroom: 133, extra: 133 });
  });

  it('has no shares on Friday, before a chore starts, or after it ends', () => {
    expect(planForDay(TWO, '2026-12-18', 2000).shares).toEqual({});
    expect(planForDay([task('later', 0, { startDate: '2026-12-16' })], TUE, 2000).shares).toEqual({});
    expect(planForDay([task('ended', 0, { endDate: '2026-12-14' })], TUE, 2000).shares).toEqual({});
  });
});

describe('dayCredit', () => {
  const plan: DayPlan = { value: 400, shares: { dishes: 200, playroom: 200 } };
  it('credits each done chore its share', () => {
    expect(dayCredit(plan, (id) => id === 'dishes', false)).toEqual({ excused: false, tasks: { dishes: 200 }, excusedTopUp: 0, total: 200 });
    expect(dayCredit(plan, () => true, false).total).toBe(400);
    expect(dayCredit(plan, () => false, false).total).toBe(0);
  });

  it('an excused day is worth the full day value, however much was done', () => {
    expect(dayCredit(plan, () => false, true)).toEqual({ excused: true, tasks: {}, excusedTopUp: 400, total: 400 });
    expect(dayCredit(plan, (id) => id === 'dishes', true)).toEqual({ excused: true, tasks: { dishes: 200 }, excusedTopUp: 200, total: 400 });
    expect(dayCredit(plan, () => true, true).total).toBe(400);
  });

  it('only chores in the fixed plan count; a day without chores earns nothing even if excused', () => {
    expect(dayCredit(plan, (id) => id === 'new-chore', false).total).toBe(0);
    expect(dayCredit({ value: 400, shares: {} }, () => true, true).total).toBe(0);
  });
});

describe('creditChanges (the money-history lines)', () => {
  const plan: DayPlan = { value: 400, shares: { dishes: 200, playroom: 200 } };
  const state = (done: string[], excused = false) => dayCredit(plan, (id) => done.includes(id), excused);

  it('one line per chore ticked or unticked', () => {
    expect(creditChanges(NO_CREDIT, state(['dishes']))).toEqual([{ kind: 'chore', taskId: 'dishes', delta: 200 }]);
    expect(creditChanges(state(['dishes']), state(['dishes', 'playroom']))).toEqual([{ kind: 'chore', taskId: 'playroom', delta: 200 }]);
    expect(creditChanges(state(['dishes', 'playroom']), state(['playroom']))).toEqual([{ kind: 'chore', taskId: 'dishes', delta: -200 }]);
    expect(creditChanges(NO_CREDIT, state(['dishes', 'playroom']))).toEqual([
      { kind: 'chore', taskId: 'dishes', delta: 200 },
      { kind: 'chore', taskId: 'playroom', delta: 200 },
    ]);
  });

  it('nothing when nothing changed', () => {
    expect(creditChanges(state(['dishes']), state(['dishes']))).toEqual([]);
  });

  it('excusing or un-excusing is one line for the whole difference', () => {
    expect(creditChanges(state(['dishes']), state(['dishes'], true))).toEqual([{ kind: 'excused', taskId: null, delta: 200 }]);
    expect(creditChanges(state([], true), state([]))).toEqual([{ kind: 'excused', taskId: null, delta: -400 }]);
    expect(creditChanges(state(['dishes', 'playroom'], true), state(['dishes', 'playroom']))).toEqual([]);
  });

  it('ticks on a day that stays excused add no lines', () => {
    expect(creditChanges(state([], true), state(['dishes'], true))).toEqual([]);
  });

  it('the lines always add up to the change in the day’s total', () => {
    const states = [[], ['dishes'], ['playroom'], ['dishes', 'playroom']].flatMap((d) => [state(d), state(d, true)]);
    for (const a of [NO_CREDIT, ...states]) {
      for (const b of states) {
        expect(creditChanges(a, b).reduce((s, c) => s + c.delta, 0)).toBe(b.total - a.total);
      }
    }
  });
});

describe('computePayout with fixed day plans', () => {
  it('uses the stored plan instead of today’s chore list for that day', () => {
    const tasks = [...TWO, task('extra', 2)];
    const done = new Set([doneKey(TUE, 'dishes'), doneKey(TUE, 'extra')]);
    const free = computePayout({ tasks, done, excused: new Set(), start: TUE, end: TUE, maxAgorot: 2000 });
    expect(free.amountAgorot).toBe(134 + 133);
    const plans = new Map([[TUE, { value: 400, shares: { dishes: 200, playroom: 200 } }]]);
    const fixed = computePayout({ tasks, done, excused: new Set(), start: TUE, end: TUE, maxAgorot: 2000, plans });
    expect(fixed.amountAgorot).toBe(200);
    expect(fixed.days[0]).toMatchObject({ chores: 2, done: 1, earnedAgorot: 200 });
  });
});

describe('creditedSoFar and lockedThroughOn', () => {
  it('a week shows only what has been credited by today (an excused day still to come counts when it arrives)', () => {
    const r = computePayout({ tasks: TWO, done: new Set([doneKey('2026-12-14', 'dishes')]), excused: new Set(['2026-12-17']), start: '2026-12-13', end: '2026-12-17', maxAgorot: 2000 });
    expect(r.amountAgorot).toBe(600);
    expect(creditedSoFar(r, TUE)).toBe(200);
    expect(creditedSoFar(r, '2026-12-17')).toBe(600);
  });

  it('Friday morning locks through the Thursday before', () => {
    expect(lockedThroughOn('2026-12-18')).toBe('2026-12-17'); // Friday
    expect(lockedThroughOn('2026-12-19')).toBe('2026-12-17'); // Saturday
    expect(lockedThroughOn(TUE)).toBe('2026-12-10');
    expect(lockedThroughOn('2026-12-17')).toBe('2026-12-10'); // Thursday: this week still open
  });
});
