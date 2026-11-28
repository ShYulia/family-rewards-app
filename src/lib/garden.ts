/**
 * Layout and progress logic for the children's heart-flower gardens. Pure functions, no React,
 * so they can be unit-tested. Every earned heart is one blooming flower with a heart centre.
 */

export type GardenKind = 'fairy' | 'sunny';

export type FairyFlower = 'daisy' | 'cosmos' | 'tulip' | 'rose' | 'bell' | 'lavender';
export type SunnyFlower = 'sunflower' | 'poppy' | 'redTulip' | 'marigold' | 'gerbera' | 'zinnia';
export type FlowerKind = FairyFlower | SunnyFlower;

/** The garden is drawn on a fixed design canvas and scaled to the screen width. */
export const GARDEN_WIDTH = 1200;
export const GARDEN_HEIGHT = 400;
/** One flower spot per heart of the 20-heart goal (PRODUCT_SPEC §3.1). */
export const GARDEN_SPOTS = 20;

/** Flowers are drawn in a 60 × 100 box; the flower head's centre sits 26% from the top. */
const FLOWER_ASPECT = 100 / 60;
const HEAD_FROM_TOP = 0.26;

interface SpotDef {
  /** Centre of the flower on the design canvas. */
  x: number;
  /** Ground line the stem stands on. */
  ground: number;
  /** Width while still a bud; earned flowers are drawn larger. */
  width: number;
  flower: FlowerKind;
  /** Which heart (0-based) makes this spot bloom, so the garden fills evenly. */
  rank: number;
}

// Three depths (back, middle, front), listed back to front so nearer flowers overlap farther ones.
const FAIRY_SPOTS: SpotDef[] = [
  { x: 200, ground: 262, width: 44, flower: 'lavender', rank: 9 },
  { x: 300, ground: 262, width: 44, flower: 'daisy', rank: 2 },
  { x: 420, ground: 262, width: 44, flower: 'bell', rank: 14 },
  { x: 560, ground: 262, width: 44, flower: 'cosmos', rank: 6 },
  { x: 690, ground: 262, width: 44, flower: 'tulip', rank: 17 },
  { x: 980, ground: 262, width: 44, flower: 'rose', rank: 11 },
  { x: 1080, ground: 262, width: 44, flower: 'daisy', rank: 4 },
  { x: 150, ground: 322, width: 54, flower: 'rose', rank: 12 },
  { x: 250, ground: 322, width: 54, flower: 'tulip', rank: 7 },
  { x: 450, ground: 322, width: 54, flower: 'daisy', rank: 1 },
  { x: 520, ground: 322, width: 54, flower: 'lavender', rank: 15 },
  { x: 770, ground: 322, width: 54, flower: 'cosmos', rank: 3 },
  { x: 880, ground: 322, width: 54, flower: 'bell', rank: 18 },
  { x: 980, ground: 322, width: 54, flower: 'tulip', rank: 8 },
  { x: 1060, ground: 322, width: 54, flower: 'lavender', rank: 13 },
  { x: 90, ground: 392, width: 66, flower: 'cosmos', rank: 10 },
  { x: 300, ground: 392, width: 66, flower: 'rose', rank: 5 },
  { x: 760, ground: 392, width: 66, flower: 'daisy', rank: 0 },
  { x: 900, ground: 392, width: 66, flower: 'tulip', rank: 16 },
  { x: 1140, ground: 392, width: 66, flower: 'rose', rank: 19 },
];

const SUNNY_SPOTS: SpotDef[] = [
  { x: 300, ground: 266, width: 46, flower: 'gerbera', rank: 9 },
  { x: 400, ground: 266, width: 46, flower: 'sunflower', rank: 2 },
  { x: 470, ground: 266, width: 46, flower: 'zinnia', rank: 14 },
  { x: 580, ground: 266, width: 46, flower: 'redTulip', rank: 6 },
  { x: 760, ground: 266, width: 46, flower: 'marigold', rank: 17 },
  { x: 870, ground: 266, width: 46, flower: 'sunflower', rank: 11 },
  { x: 1060, ground: 266, width: 46, flower: 'poppy', rank: 4 },
  { x: 160, ground: 326, width: 56, flower: 'poppy', rank: 12 },
  { x: 230, ground: 326, width: 56, flower: 'marigold', rank: 7 },
  { x: 340, ground: 326, width: 56, flower: 'sunflower', rank: 1 },
  { x: 520, ground: 326, width: 56, flower: 'zinnia', rank: 15 },
  { x: 690, ground: 326, width: 56, flower: 'gerbera', rank: 3 },
  { x: 820, ground: 326, width: 56, flower: 'redTulip', rank: 18 },
  { x: 940, ground: 326, width: 56, flower: 'poppy', rank: 8 },
  { x: 1080, ground: 326, width: 56, flower: 'marigold', rank: 13 },
  { x: 80, ground: 394, width: 70, flower: 'sunflower', rank: 10 },
  { x: 300, ground: 394, width: 70, flower: 'poppy', rank: 5 },
  { x: 700, ground: 394, width: 70, flower: 'redTulip', rank: 0 },
  { x: 900, ground: 394, width: 70, flower: 'sunflower', rank: 16 },
  { x: 1110, ground: 394, width: 70, flower: 'zinnia', rank: 19 },
];

const SPOTS: Record<GardenKind, SpotDef[]> = { fairy: FAIRY_SPOTS, sunny: SUNNY_SPOTS };

/** Earned flowers are drawn larger than buds so the girls can spot and count them. Tuned so both gardens match. */
const EARNED_SCALE: Record<GardenKind, number> = { fairy: 1.35, sunny: 1.3 };

/** Naomi has the fairy garden and Arbel the sunny one; any other child alternates by order. */
export function gardenKindFor(childId: string, order: number): GardenKind {
  if (childId === 'naomi') return 'fairy';
  if (childId === 'arbel') return 'sunny';
  return order % 2 === 0 ? 'sunny' : 'fairy';
}

export interface FlowerSpot {
  /** Index in draw order (back to front). */
  index: number;
  flower: FlowerKind;
  earned: boolean;
  rank: number;
  /** Top-left corner and size on the design canvas. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Centre of the flower head, where a butterfly can land. */
  headX: number;
  headY: number;
}

/** Number of flowers to show as earned: one per heart toward the current goal, at most 20. */
export function earnedFlowers(heartProgress: number): number {
  return Math.max(0, Math.min(GARDEN_SPOTS, Math.floor(heartProgress)));
}

export function layoutGarden(kind: GardenKind, heartProgress: number): FlowerSpot[] {
  const earnedCount = earnedFlowers(heartProgress);
  return SPOTS[kind].map((spot, index) => {
    const earned = spot.rank < earnedCount;
    const width = earned ? Math.round(spot.width * EARNED_SCALE[kind]) : spot.width;
    const height = Math.round(width * FLOWER_ASPECT);
    const y = spot.ground - height;
    return {
      index,
      flower: spot.flower,
      earned,
      rank: spot.rank,
      x: spot.x - width / 2,
      y,
      width,
      height,
      headX: spot.x,
      headY: y + height * HEAD_FROM_TOP,
    };
  });
}

/** Extra scenery that appears as the garden fills (5, 10 and 15 hearts). */
export function gardenExtras(heartProgress: number) {
  const n = earnedFlowers(heartProgress);
  return { tier1: n >= 5, tier2: n >= 10, tier3: n >= 15 };
}

/**
 * The first heart rank that should play its bloom animation. Flowers with rank in
 * [result, progress) bloom one after another; all others are drawn still.
 * - `seen` is the progress this tablet last showed (null on first launch: nothing animates).
 * - Only hearts that arrived since then bloom, at most `maxAnimated` of them.
 * - After a reward resets progress (or a heart is undone) nothing animates.
 */
export function bloomFrom(seen: number | null, heartProgress: number, maxAnimated = 3): number {
  const progress = earnedFlowers(heartProgress);
  if (seen === null || progress <= seen) return progress;
  return Math.max(seen, progress - maxAnimated);
}
