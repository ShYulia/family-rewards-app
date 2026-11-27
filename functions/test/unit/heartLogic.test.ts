import { describe, expect, it } from 'vitest';
import { EMPTY_SUMMARY, normalizeSummary, normalizeThreshold, planHeart, type HeartState } from '../../src/heartLogic.js';

const fresh: HeartState = { childId: 'naomi', applied: false, removed: false, reversed: false };

describe('planHeart', () => {
  it('counts a new heart', () => {
    const plan = planHeart(fresh, EMPTY_SUMMARY, 20);
    expect(plan).toMatchObject({ kind: 'apply', earnedChoice: false, summary: { heartProgress: 1, heartsLifetime: 1, choicesEarned: 0 } });
  });

  it('earns a family choice on the 20th heart and restarts progress at zero', () => {
    const plan = planHeart(fresh, { heartProgress: 19, heartsLifetime: 19, choicesEarned: 0 }, 20);
    expect(plan).toMatchObject({ kind: 'apply', earnedChoice: true, summary: { heartProgress: 0, heartsLifetime: 20, choicesEarned: 1 } });
  });

  it('earns at a lowered threshold even when progress was already above it', () => {
    const plan = planHeart(fresh, { heartProgress: 18, heartsLifetime: 40, choicesEarned: 2 }, 15);
    expect(plan).toMatchObject({ kind: 'apply', earnedChoice: true, summary: { heartProgress: 0, choicesEarned: 3 } });
  });

  it('reverses a removed heart, never going below zero and never revoking a choice', () => {
    const plan = planHeart({ ...fresh, applied: true, removed: true }, { heartProgress: 0, heartsLifetime: 20, choicesEarned: 1 }, 20);
    expect(plan).toMatchObject({ kind: 'reverse', summary: { heartProgress: 0, heartsLifetime: 19, choicesEarned: 1 } });
  });

  it('does nothing for an already applied heart', () => {
    expect(planHeart({ ...fresh, applied: true }, EMPTY_SUMMARY, 20)).toEqual({ kind: 'none' });
  });

  it('does nothing for an already reversed heart', () => {
    expect(planHeart({ ...fresh, applied: true, removed: true, reversed: true }, EMPTY_SUMMARY, 20)).toEqual({ kind: 'none' });
  });

  it('skips a heart removed before it was counted', () => {
    expect(planHeart({ ...fresh, removed: true }, EMPTY_SUMMARY, 20)).toEqual({ kind: 'skip-removed' });
  });
});

describe('normalizers', () => {
  it('falls back to 20 for bad thresholds', () => {
    expect(normalizeThreshold(undefined)).toBe(20);
    expect(normalizeThreshold(0)).toBe(20);
    expect(normalizeThreshold(2.5)).toBe(20);
    expect(normalizeThreshold(15)).toBe(15);
  });

  it('cleans up missing or invalid summary fields', () => {
    expect(normalizeSummary(undefined)).toEqual(EMPTY_SUMMARY);
    expect(normalizeSummary({ heartProgress: -3, heartsLifetime: 7 })).toEqual({ heartProgress: 0, heartsLifetime: 7, choicesEarned: 0 });
  });
});
