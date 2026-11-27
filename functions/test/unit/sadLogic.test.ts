import { describe, expect, it } from 'vitest';
import { planSad, type WeekConsequence } from '../../src/sadLogic.js';

const fresh = { counted: false, removed: false, uncounted: false };
const removedCounted = { counted: true, removed: true, uncounted: false };

describe('planSad', () => {
  it('counts the 1st and 2nd sad face without a consequence', () => {
    expect(planSad(fresh, { count: 0, consequencesActive: 0 }, [])).toEqual({ kind: 'count', createConsequence: false, week: { count: 1, consequencesActive: 0 } });
    expect(planSad(fresh, { count: 1, consequencesActive: 0 }, [])).toMatchObject({ createConsequence: false, week: { count: 2 } });
  });

  it('makes a consequence due at the 3rd, and the next only at the 6th', () => {
    expect(planSad(fresh, { count: 2, consequencesActive: 0 }, [])).toEqual({ kind: 'count', createConsequence: true, week: { count: 3, consequencesActive: 1 } });
    expect(planSad(fresh, { count: 3, consequencesActive: 1 }, [])).toMatchObject({ createConsequence: false, week: { count: 4 } });
    expect(planSad(fresh, { count: 5, consequencesActive: 1 }, [])).toEqual({ kind: 'count', createConsequence: true, week: { count: 6, consequencesActive: 2 } });
  });

  it('cancels a not-yet-completed consequence when a correction drops below three', () => {
    const due: WeekConsequence[] = [{ id: 'c1', status: 'scheduled', dueAtMs: 1 }];
    expect(planSad(removedCounted, { count: 3, consequencesActive: 1 }, due)).toEqual({
      kind: 'uncount',
      cancelConsequenceId: 'c1',
      week: { count: 2, consequencesActive: 0 },
    });
  });

  it('keeps a completed consequence — and a recount to three creates no duplicate', () => {
    const done: WeekConsequence[] = [{ id: 'c1', status: 'completed', dueAtMs: 1 }];
    const after = planSad(removedCounted, { count: 3, consequencesActive: 1 }, done);
    expect(after).toEqual({ kind: 'uncount', cancelConsequenceId: null, week: { count: 2, consequencesActive: 1 } });
    expect(planSad(fresh, { count: 2, consequencesActive: 1 }, done)).toMatchObject({ createConsequence: false, week: { count: 3 } });
  });

  it('cancels only the most recent unfinished consequence', () => {
    const two: WeekConsequence[] = [
      { id: 'first', status: 'due', dueAtMs: 1 },
      { id: 'second', status: 'due', dueAtMs: 2 },
    ];
    expect(planSad(removedCounted, { count: 6, consequencesActive: 2 }, two)).toMatchObject({ cancelConsequenceId: 'second', week: { count: 5, consequencesActive: 1 } });
  });

  it('does not cancel anything while the count still meets the threshold', () => {
    const due: WeekConsequence[] = [{ id: 'c1', status: 'due', dueAtMs: 1 }];
    expect(planSad(removedCounted, { count: 4, consequencesActive: 1 }, due)).toMatchObject({ cancelConsequenceId: null, week: { count: 3, consequencesActive: 1 } });
  });

  it('skips a sad face removed before it was counted, and ignores finished records', () => {
    expect(planSad({ counted: false, removed: true, uncounted: false }, { count: 0, consequencesActive: 0 }, [])).toEqual({ kind: 'skip-removed' });
    expect(planSad({ counted: true, removed: false, uncounted: false }, { count: 1, consequencesActive: 0 }, [])).toEqual({ kind: 'none' });
    expect(planSad({ counted: true, removed: true, uncounted: true }, { count: 1, consequencesActive: 0 }, [])).toEqual({ kind: 'none' });
  });
});
