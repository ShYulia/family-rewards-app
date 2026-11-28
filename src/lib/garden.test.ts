import { describe, expect, it } from '@jest/globals';
import { bloomFrom, gardenExtras, gardenKindFor, GARDEN_SPOTS, layoutGarden } from './garden';

describe('garden theme per child', () => {
  it('gives Naomi the fairy garden and Arbel the sunny garden', () => {
    expect(gardenKindFor('naomi', 1)).toBe('fairy');
    expect(gardenKindFor('arbel', 0)).toBe('sunny');
  });

  it('alternates by order for any other child', () => {
    expect(gardenKindFor('someone', 0)).toBe('sunny');
    expect(gardenKindFor('someone', 1)).toBe('fairy');
  });
});

describe('garden layout', () => {
  for (const kind of ['fairy', 'sunny'] as const) {
    it(`${kind}: has one spot per heart, each heart rank exactly once`, () => {
      const spots = layoutGarden(kind, 0);
      expect(spots).toHaveLength(GARDEN_SPOTS);
      expect(spots.map((s) => s.rank).sort((a, b) => a - b)).toEqual(Array.from({ length: GARDEN_SPOTS }, (_, i) => i));
    });

    it(`${kind}: one earned flower per heart, capped at 20`, () => {
      expect(layoutGarden(kind, 0).filter((s) => s.earned)).toHaveLength(0);
      expect(layoutGarden(kind, 7).filter((s) => s.earned)).toHaveLength(7);
      expect(layoutGarden(kind, 20).filter((s) => s.earned)).toHaveLength(20);
      expect(layoutGarden(kind, 25).filter((s) => s.earned)).toHaveLength(20);
    });

    it(`${kind}: earned flowers are drawn larger and stay on the same ground line`, () => {
      const bud = layoutGarden(kind, 0)[0];
      const earned = layoutGarden(kind, 20)[0];
      expect(earned.width).toBeGreaterThan(bud.width * 1.25);
      expect(earned.y + earned.height).toBeCloseTo(bud.y + bud.height, 0);
      expect(earned.headX).toBe(bud.headX);
    });
  }

  it('both gardens show earned flowers at about the same size', () => {
    const fairy = layoutGarden('fairy', 20);
    const sunny = layoutGarden('sunny', 20);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const ratio = avg(fairy.map((s) => s.width)) / avg(sunny.map((s) => s.width));
    expect(ratio).toBeGreaterThan(0.95);
    expect(ratio).toBeLessThan(1.05);
  });
});

describe('garden extras', () => {
  it('unlock at 5, 10 and 15 hearts', () => {
    expect(gardenExtras(4)).toEqual({ tier1: false, tier2: false, tier3: false });
    expect(gardenExtras(5)).toEqual({ tier1: true, tier2: false, tier3: false });
    expect(gardenExtras(12)).toEqual({ tier1: true, tier2: true, tier3: false });
    expect(gardenExtras(19)).toEqual({ tier1: true, tier2: true, tier3: true });
  });
});

describe('which flowers bloom', () => {
  it('animates nothing on the first launch', () => {
    expect(bloomFrom(null, 7)).toBe(7);
  });

  it('animates only the hearts that arrived since the tablet last looked', () => {
    expect(bloomFrom(6, 7)).toBe(6);
    expect(bloomFrom(4, 6)).toBe(4);
  });

  it('animates at most three at once', () => {
    expect(bloomFrom(2, 9)).toBe(6);
  });

  it('animates nothing when progress went down (reward reset or undo)', () => {
    expect(bloomFrom(19, 0)).toBe(0);
    expect(bloomFrom(8, 7)).toBe(7);
    expect(bloomFrom(7, 7)).toBe(7);
  });
});
