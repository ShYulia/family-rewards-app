import { describe, expect, it } from 'vitest';
import { isCarriedForward, oneTimeForDay, removalEndDate, type OneTimeItem } from '../../src/logic/week.js';
import { israelDateOf, israelInstantMs, oneTimeDueMs, ONE_TIME_GRACE_MS } from '../../src/oneTimeTaskLogic.js';
import { planReminder, checkDelivery, type NotifyState } from '../../src/parentTaskLogic.js';

const item = (id: string, date: string, extra: Partial<OneTimeItem> = {}): OneTimeItem => ({
  id,
  childId: 'naomi',
  date,
  done: false,
  doneDate: null,
  deleted: false,
  ...extra,
});

describe('one-time tasks: which day shows them (D94)', () => {
  const today = '2026-12-16';
  const tasks = [
    item('today', today),
    item('carried', '2026-12-14'),
    item('future', '2026-12-18'),
    item('done-earlier', '2026-12-14', { done: true, doneDate: '2026-12-15' }),
    item('done-today', '2026-12-15', { done: true, doneDate: today }),
    item('removed', today, { deleted: true }),
    item('removed-open-old', '2026-12-10', { deleted: true }),
  ];
  const ids = (day: string) => oneTimeForDay(tasks, day, today).map((t) => t.id);

  it('today: its own tasks, open ones carried forward from earlier days, and the ones done today', () => {
    expect(ids(today)).toEqual(['carried', 'done-today', 'today']);
  });

  it('an earlier day: tasks of that date and tasks done that day; a removed task never shows', () => {
    expect(ids('2026-12-14')).toEqual(['carried']);
    expect(ids('2026-12-15')).toEqual(['done-earlier']);
    expect(ids('2026-12-10')).toEqual([]);
  });

  it('a later day: only that date (carrying forward happens day by day)', () => {
    expect(ids('2026-12-18')).toEqual(['future']);
    expect(ids('2026-12-17')).toEqual([]);
  });

  it('Friday and Saturday are fine for one-time tasks', () => {
    const friday = [item('fri', '2026-12-18')];
    expect(oneTimeForDay(friday, '2026-12-18', '2026-12-18').map((t) => t.id)).toEqual(['fri']);
    expect(oneTimeForDay(friday, '2026-12-19', '2026-12-19').map((t) => t.id)).toEqual(['fri']); // Saturday, still open
  });

  it('marks carried tasks', () => {
    expect(isCarriedForward(item('a', '2026-12-14'), today)).toBe(true);
    expect(isCarriedForward(item('b', today), today)).toBe(false);
    expect(isCarriedForward(item('c', '2026-12-14', { done: true, doneDate: today }), today)).toBe(false);
  });
});

describe('removing a recurring chore keeps today (D94)', () => {
  it('a running chore ends today: today\'s checkmark and money stay, gone from tomorrow', () => {
    expect(removalEndDate('2026-12-01', '2026-12-16', '2026-12-10')).toBe('2026-12-16');
  });
  it('a chore that has not started yet is cancelled (ends before it starts)', () => {
    expect(removalEndDate('2026-12-17', '2026-12-16', '2026-12-10')).toBe('2026-12-15');
    // Friday morning after the payout: never inside the paid week.
    expect(removalEndDate('2026-12-13', '2026-12-11', '2026-12-10')).toBe('2026-12-11');
  });
});

describe('Israel time on the server', () => {
  it('winter (UTC+2) and summer (UTC+3)', () => {
    expect(new Date(israelInstantMs('2026-12-16', '17:00')).toISOString()).toBe('2026-12-16T15:00:00.000Z');
    expect(new Date(israelInstantMs('2026-07-01', '17:00')).toISOString()).toBe('2026-07-01T14:00:00.000Z');
    expect(israelDateOf(Date.UTC(2026, 11, 16, 22, 30))).toBe('2026-12-17'); // 00:30 in Israel
  });
});

describe('one-time reminders: daily until done (D95)', () => {
  const at = (d: string, t: string) => israelInstantMs(d, t);
  const MIN = 60_000;

  it('today at its time; once that passed (beyond the grace period), tomorrow', () => {
    expect(oneTimeDueMs('2026-12-16', '17:00', null, at('2026-12-16', '15:00'))).toBe(at('2026-12-16', '17:00'));
    expect(oneTimeDueMs('2026-12-16', '17:00', null, at('2026-12-16', '17:10'))).toBe(at('2026-12-16', '17:00')); // within grace
    expect(oneTimeDueMs('2026-12-16', '17:00', null, at('2026-12-16', '18:00'))).toBe(at('2026-12-17', '17:00'));
  });

  it('after one was sent, the next is the following day (also when Cloud Tasks fired a moment early)', () => {
    const sent = at('2026-12-16', '17:00');
    expect(oneTimeDueMs('2026-12-16', '17:00', sent, sent - 2_000)).toBe(at('2026-12-17', '17:00'));
    expect(oneTimeDueMs('2026-12-16', '17:00', sent, sent + 5 * MIN)).toBe(at('2026-12-17', '17:00'));
  });

  it('a task dated later waits for its date; an old open task reminds today', () => {
    expect(oneTimeDueMs('2026-12-20', '08:00', null, at('2026-12-16', '09:00'))).toBe(at('2026-12-20', '08:00'));
    expect(oneTimeDueMs('2026-12-01', '19:30', null, at('2026-12-16', '09:00'))).toBe(at('2026-12-16', '19:30'));
  });

  it('no reminder time → nothing', () => {
    expect(oneTimeDueMs('2026-12-16', null, null, at('2026-12-16', '09:00'))).toBeNull();
  });

  it('the shared planner sends at the time itself (no lead) and accepts a short delay; parents keep 30 min / no grace', () => {
    const now = at('2026-12-16', '15:00');
    const due = at('2026-12-16', '17:00');
    const plan = planReminder('f', 't', { open: true, dueMs: due, updatedMs: 1 }, null, now, 0, ONE_TIME_GRACE_MS);
    expect(plan.action === 'schedule' && plan.next.sendAtMs).toBe(due);
    const notify: NotifyState = plan.action === 'schedule' ? plan.next : (null as never);
    expect(checkDelivery({ open: true, dueMs: due, updatedMs: 1 }, notify, notify.id, due + 2 * MIN, ONE_TIME_GRACE_MS)).toEqual({ ok: true });
    expect(checkDelivery({ open: true, dueMs: due, updatedMs: 1 }, notify, notify.id, due + 31 * MIN, ONE_TIME_GRACE_MS)).toEqual({ ok: false, reason: 'too-late' });
    // Default (parents' tasks): 30 minutes before, no grace.
    const parent = planReminder('f', 't', { open: true, dueMs: due, updatedMs: 1 }, null, now);
    expect(parent.action === 'schedule' && parent.next.sendAtMs).toBe(due - 30 * MIN);
  });
});
