/**
 * Pure rules for the weekly sad-face count and the "one tablet-free day" consequence
 * (PRODUCT_SPEC §3.4, decisions D44–D60). No Firebase imports.
 *
 * A sad-face record moves through:
 *   created              -> countedAt*        (+1 in the week it was recorded)
 *   counted + removed    -> uncountedAt*      (−1; may cancel a not-yet-completed consequence)
 *   removed before count -> neverCounted*     (nothing changes)
 *
 * Consequences in a week: one is created each time count reaches 3 × (active + 1), where
 * `active` = consequences of that week that are not cancelled. A completed consequence stays
 * active, so it keeps "using up" its group of three and can never be duplicated by a recount.
 */
import { SAD_THRESHOLD } from './logic/week.js';

export interface SadState {
  counted: boolean;
  removed: boolean;
  uncounted: boolean;
}

export interface WeekState {
  count: number;
  consequencesActive: number;
}

export interface WeekConsequence {
  id: string;
  status: 'due' | 'scheduled' | 'completed' | 'cancelled';
  /** creation order within the week (milliseconds) */
  dueAtMs: number;
}

export type SadPlan =
  | { kind: 'none' }
  | { kind: 'skip-removed' }
  | { kind: 'count'; week: WeekState; createConsequence: boolean }
  | { kind: 'uncount'; week: WeekState; cancelConsequenceId: string | null };

export function planSad(event: SadState, week: WeekState, consequences: WeekConsequence[], threshold = SAD_THRESHOLD): SadPlan {
  if (!event.counted && !event.removed) {
    const count = week.count + 1;
    const createConsequence = count >= threshold * (week.consequencesActive + 1);
    return {
      kind: 'count',
      createConsequence,
      week: { count, consequencesActive: week.consequencesActive + (createConsequence ? 1 : 0) },
    };
  }

  if (event.counted && event.removed && !event.uncounted) {
    const count = Math.max(0, week.count - 1);
    let active = week.consequencesActive;
    let cancelConsequenceId: string | null = null;
    if (count < threshold * active) {
      // Cancel the most recent consequence that has not been completed yet (D54).
      const candidate = consequences
        .filter((c) => c.status === 'due' || c.status === 'scheduled')
        .sort((a, b) => b.dueAtMs - a.dueAtMs)[0];
      if (candidate) {
        cancelConsequenceId = candidate.id;
        active -= 1;
      }
      // If every consequence is already completed, it stays in history and stays active.
    }
    return { kind: 'uncount', cancelConsequenceId, week: { count, consequencesActive: active } };
  }

  if (!event.counted && event.removed && !event.uncounted) return { kind: 'skip-removed' };
  return { kind: 'none' };
}
