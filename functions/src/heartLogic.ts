/**
 * Pure heart-accounting rules. No Firebase imports, so this is easy to unit test.
 *
 * A heart document moves through these states (fields written by the server are marked *):
 *   created            -> appliedAt* set        (counted: +1 progress, +1 lifetime)
 *   applied + removed  -> reversedAt* set       (un-counted: -1 progress (never below 0), -1 lifetime)
 *   removed before it was ever applied -> reversedAt* + neverApplied* (nothing counted)
 *
 * Each transition happens at most once, which makes the trigger safe to retry.
 */

export const DEFAULT_HEART_THRESHOLD = 20;

export interface HeartState {
  childId: string;
  applied: boolean;
  removed: boolean;
  reversed: boolean;
}

export interface SummaryState {
  heartProgress: number;
  heartsLifetime: number;
  choicesEarned: number;
}

export const EMPTY_SUMMARY: SummaryState = {
  heartProgress: 0,
  heartsLifetime: 0,
  choicesEarned: 0,
};

export type HeartPlan =
  | { kind: 'none' }
  | { kind: 'apply'; summary: SummaryState; progressAfter: number; earnedChoice: boolean }
  | { kind: 'reverse'; summary: SummaryState; progressAfter: number }
  | { kind: 'skip-removed' };

export function normalizeThreshold(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 100) {
    return DEFAULT_HEART_THRESHOLD;
  }
  return value;
}

export function normalizeSummary(value: Partial<SummaryState> | undefined): SummaryState {
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  return {
    heartProgress: num(value?.heartProgress),
    heartsLifetime: num(value?.heartsLifetime),
    choicesEarned: num(value?.choicesEarned),
  };
}

export function planHeart(heart: HeartState, current: SummaryState, threshold: number): HeartPlan {
  if (!heart.applied && !heart.removed) {
    let progress = current.heartProgress + 1;
    let choicesEarned = current.choicesEarned;
    const earnedChoice = progress >= threshold;
    if (earnedChoice) {
      // Reaching the threshold earns one family choice and restarts progress from zero.
      progress = 0;
      choicesEarned += 1;
    }
    return {
      kind: 'apply',
      earnedChoice,
      progressAfter: progress,
      summary: {
        heartProgress: progress,
        heartsLifetime: current.heartsLifetime + 1,
        choicesEarned,
      },
    };
  }

  if (heart.applied && heart.removed && !heart.reversed) {
    // An already earned family choice is never taken back; progress just cannot go below zero.
    const progress = Math.max(0, current.heartProgress - 1);
    return {
      kind: 'reverse',
      progressAfter: progress,
      summary: {
        heartProgress: progress,
        heartsLifetime: Math.max(0, current.heartsLifetime - 1),
        choicesEarned: current.choicesEarned,
      },
    };
  }

  if (!heart.applied && heart.removed && !heart.reversed) {
    return { kind: 'skip-removed' };
  }

  return { kind: 'none' };
}
