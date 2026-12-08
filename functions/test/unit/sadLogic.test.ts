import { describe, expect, it } from 'vitest';
import { planWeek, type WeekConsequence, type WeekEvent } from '../../src/sadLogic.js';

/** Reminder r<n>, created at minute n. */
const r = (n: number, extra: Partial<WeekEvent> = {}): WeekEvent => ({
  id: `r${n}`,
  createdMs: n * 60_000,
  removed: false,
  resolved: false,
  resolvedMs: 0,
  consequenceId: null,
  cleared: false,
  ...extra,
});

const day = (id: string, reminderIds: string[] | null, extra: Partial<WeekConsequence> = {}): WeekConsequence => ({
  id,
  status: 'due',
  dueAtMs: 1,
  reminderIds,
  cancelledByParent: false,
  triggeredBy: reminderIds ? reminderIds[reminderIds.length - 1] : null,
  resolvedCount: 0,
  ...extra,
});

/** Applies a plan's results, as the server would, so a test can continue from there. */
function apply(events: WeekEvent[], consequences: WeekConsequence[]) {
  const plan = planWeek(events, consequences);
  const nextEvents = events.map((e) => (plan.events[e.id] ? { ...e, ...plan.events[e.id] } : e));
  const nextDays = consequences.map((c) => {
    const ch = plan.consequences[c.id];
    return ch ? { ...c, reminderIds: ch.reminderIds ?? c.reminderIds, resolvedCount: ch.resolvedCount ?? c.resolvedCount, status: ch.status ?? c.status } : c;
  });
  for (const c of plan.creates) nextDays.push(day(c.id, c.reminderIds));
  return { plan, events: nextEvents, days: nextDays };
}

describe('planWeek — counting toward three', () => {
  it('1 and 2 reminders: no day, marks follow the count', () => {
    expect(planWeek([r(1)], []).summary).toMatchObject({ count: 1, open: 1, pendingActive: 0 });
    const two = planWeek([r(1), r(2)], []);
    expect(two.creates).toEqual([]);
    expect(two.summary).toMatchObject({ count: 2, open: 2 });
  });

  it('the 3rd makes one day due, linked to exactly those three', () => {
    const plan = planWeek([r(1), r(2), r(3)], []);
    expect(plan.creates).toEqual([{ id: 'r3', reminderIds: ['r1', 'r2', 'r3'] }]);
    expect(plan.events).toEqual({
      r1: { consequenceId: 'r3', cleared: false },
      r2: { consequenceId: 'r3', cleared: false },
      r3: { consequenceId: 'r3', cleared: false },
    });
    expect(plan.summary).toMatchObject({ count: 3, open: 0, pendingActive: 3, consequencesActive: 1 });
  });

  it('counting continues: the 4th starts a new row, the 6th makes a second day', () => {
    let s = apply([r(1), r(2), r(3)], []);
    s = apply([...s.events, r(4)], s.days);
    expect(s.plan.creates).toEqual([]);
    expect(s.plan.summary).toMatchObject({ open: 1, pendingActive: 3, count: 4 });
    s = apply([...s.events, r(5), r(6)], s.days);
    expect(s.plan.creates).toEqual([{ id: 'r6', reminderIds: ['r4', 'r5', 'r6'] }]);
  });

  it('is stable: running again on its own result changes nothing', () => {
    const s = apply([r(1), r(2), r(3), r(4)], []);
    const again = planWeek(s.events, s.days);
    expect(again.events).toEqual({});
    expect(again.consequences).toEqual({});
    expect(again.creates).toEqual([]);
  });
});

describe('planWeek — resolving a reminder (D85)', () => {
  it('a resolved reminder no longer counts toward three', () => {
    const plan = planWeek([r(1, { resolved: true, resolvedMs: 9 }), r(2), r(3)], []);
    expect(plan.creates).toEqual([]);
    expect(plan.summary).toMatchObject({ count: 2, open: 2, resolved: 1, lastResolvedMs: 9 });
  });

  it('two reminders, one resolved, then a third: still no day', () => {
    const plan = planWeek([r(1), r(2, { resolved: true }), r(3)], []);
    expect(plan.creates).toEqual([]);
    expect(plan.summary.open).toBe(2);
  });

  it('resolving after the day was triggered never cancels it: parents decide', () => {
    let s = apply([r(1), r(2), r(3)], []);
    s = apply(s.events.map((e) => (e.id === 'r2' ? { ...e, resolved: true } : e)), s.days);
    expect(s.plan.consequences.r3).toEqual({ resolvedCount: 1 });
    expect(s.days[0].status).toBe('due');
    expect(s.plan.summary).toMatchObject({ pendingActive: 2, open: 0, resolved: 1 });
    // The resolved reminder stays linked to its day (history).
    expect(s.events.find((e) => e.id === 'r2')).toMatchObject({ consequenceId: 'r3', cleared: false });
  });
});

describe('planWeek — removing a reminder given by mistake (D54)', () => {
  it('before any day: it simply stops counting', () => {
    expect(planWeek([r(1, { removed: true }), r(2)], []).summary).toMatchObject({ count: 1, open: 1 });
  });

  it('cancels a day that has not taken place when no other reminder can take its place', () => {
    let s = apply([r(1), r(2), r(3)], []);
    s = apply(s.events.map((e) => (e.id === 'r1' ? { ...e, removed: true } : e)), s.days);
    expect(s.plan.consequences.r3).toMatchObject({ status: 'cancelled', cancelledBecauseOf: 'r1' });
    // The two others count again, toward a new three.
    expect(s.plan.summary).toMatchObject({ open: 2, pendingActive: 0, consequencesActive: 0 });
    expect(s.events.find((e) => e.id === 'r2')).toMatchObject({ consequenceId: null });
    // A new reminder makes a new day.
    s = apply([...s.events, r(4)], s.days);
    expect(s.plan.creates).toEqual([{ id: 'r4', reminderIds: ['r2', 'r3', 'r4'] }]);
  });

  it('keeps the day (and its chosen date) when a later free reminder takes the mistaken one’s place', () => {
    let s = apply([r(1), r(2), r(3), r(4)], []);
    s = apply(s.events.map((e) => (e.id === 'r1' ? { ...e, removed: true } : e)), s.days);
    expect(s.plan.consequences.r3).toEqual({ reminderIds: ['r2', 'r3', 'r4'] });
    expect(s.plan.summary).toMatchObject({ open: 0, pendingActive: 3 });
  });

  it('a mistake in a day that already took place changes nothing but history', () => {
    let s = apply([r(1), r(2), r(3)], []);
    s.days[0] = { ...s.days[0], status: 'completed' };
    s = apply(s.events, s.days);
    s = apply(s.events.map((e) => (e.id === 'r1' ? { ...e, removed: true } : e)), s.days);
    expect(s.plan.consequences).toEqual({});
    expect(s.plan.creates).toEqual([]);
  });
});

describe('planWeek — fresh start after the day (D86)', () => {
  it('completing the day clears its three reminders; the marks start from zero', () => {
    let s = apply([r(1), r(2), r(3)], []);
    s.days[0] = { ...s.days[0], status: 'completed' };
    s = apply(s.events, s.days);
    expect(s.plan.events).toEqual({
      r1: { consequenceId: 'r3', cleared: true },
      r2: { consequenceId: 'r3', cleared: true },
      r3: { consequenceId: 'r3', cleared: true },
    });
    expect(s.plan.summary).toMatchObject({ count: 0, open: 0, pendingActive: 0, cleared: 3, consequencesActive: 1 });
  });

  it('only that day’s reminders are cleared: a 4th given meanwhile still counts', () => {
    let s = apply([r(1), r(2), r(3), r(4)], []);
    s.days[0] = { ...s.days[0], status: 'completed' };
    s = apply(s.events, s.days);
    expect(s.plan.summary).toMatchObject({ count: 1, open: 1, cleared: 3 });
  });

  it('after a fresh start, three new reminders make a new day (no "next one only at six")', () => {
    let s = apply([r(1), r(2), r(3)], []);
    s.days[0] = { ...s.days[0], status: 'completed' };
    s = apply([...s.events, r(4), r(5), r(6)], s.days);
    expect(s.plan.creates).toEqual([{ id: 'r6', reminderIds: ['r4', 'r5', 'r6'] }]);
  });

  it('a day cancelled by a parent also clears its reminders, and never comes right back', () => {
    let s = apply([r(1), r(2, { resolved: true }), r(3)], []);
    expect(s.plan.creates).toEqual([]); // only two active
    s = apply([r(1), r(2), r(3)], []);
    s = apply(s.events.map((e) => (e.id === 'r2' ? { ...e, resolved: true } : e)), s.days);
    s.days[0] = { ...s.days[0], status: 'cancelled', cancelledByParent: true };
    s = apply(s.events, s.days);
    expect(s.plan.creates).toEqual([]);
    expect(s.plan.summary).toMatchObject({ count: 0, open: 0, pendingActive: 0, cleared: 3, consequencesActive: 0 });
  });
});

describe('planWeek — days created before reminders were linked', () => {
  it('an existing due day claims its three reminders instead of creating a second day', () => {
    const plan = planWeek([r(1), r(2), r(3)], [day('r3', null)]);
    expect(plan.creates).toEqual([]);
    expect(plan.consequences.r3).toEqual({ reminderIds: ['r1', 'r2', 'r3'] });
    expect(plan.summary).toMatchObject({ open: 0, pendingActive: 3 });
  });

  it('two old days claim the first and second three; a completed one clears its own', () => {
    const plan = planWeek([1, 2, 3, 4, 5, 6, 7].map((n) => r(n)), [day('r3', null, { status: 'completed' }), day('r6', null, { dueAtMs: 2 })]);
    expect(plan.consequences.r3.reminderIds).toEqual(['r1', 'r2', 'r3']);
    expect(plan.consequences.r6.reminderIds).toEqual(['r4', 'r5', 'r6']);
    expect(plan.summary).toMatchObject({ open: 1, pendingActive: 3, cleared: 3 });
  });

  it('an old cancelled day claims nothing', () => {
    const plan = planWeek([r(1), r(2, { removed: true }), r(3)], [day('r3', null, { status: 'cancelled' })]);
    expect(plan.consequences.r3).toEqual({ reminderIds: [] });
    expect(plan.summary.open).toBe(2);
  });
});
