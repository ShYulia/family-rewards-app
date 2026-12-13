import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { Txt } from '@/components/Ui';
import { gardenExtras, GARDEN_HEIGHT, GARDEN_WIDTH, layoutGarden, type FlowerSpot, type GardenKind } from '@/lib/garden';
import { gardenThemes } from '@/theme';
import Svg, { Path } from 'react-native-svg';
import { GardenFlower, HEART_PATH, type WingColors } from './art';
import { FlyingButterfly, type FlightStop } from './Butterflies';
import { Snail } from './Snail';
import { FairyBackdrop, FairyForeground, FairyLife } from './FairyScene';
import { SparkleBurst } from './motion';
import { SunnyBackdrop, SunnyForeground, SunnyLife } from './SunnyScene';

const BUTTERFLY_SIZE = 56;
const BLOOM_FIRST_DELAY = 700;
const BLOOM_STAGGER = 1100;

/** A waypoint in design pixels, or a flower spot to land on (by draw index) for `rest` ms. */
type Waypoint = { x: number; y: number } | { spot: number; rest: number };

/** Two butterflies per garden, each flying a closed loop across the whole garden. */
const FLIGHTS: Record<GardenKind, { colors: WingColors; route: Waypoint[] }[]> = {
  fairy: [
    {
      colors: { upper: '#F48FB9', lower: '#B27BE0' },
      route: [
        { x: -70, y: 130 }, { x: 90, y: 50 }, { spot: 1, rest: 3200 }, { x: 380, y: 60 }, { spot: 9, rest: 3200 },
        { x: 620, y: 140 }, { x: 700, y: 40 }, { x: 420, y: 30 }, { x: 150, y: 100 },
      ],
    },
    {
      colors: { upper: '#B57BEA', lower: '#F7A8CB' },
      route: [
        { x: 1270, y: 100 }, { x: 1000, y: 40 }, { spot: 6, rest: 3200 }, { x: 760, y: 90 }, { spot: 17, rest: 3200 },
        { x: 480, y: 60 }, { x: 300, y: 150 }, { x: 560, y: 30 }, { x: 900, y: 120 },
      ],
    },
  ],
  sunny: [
    {
      colors: { upper: '#F08A24', lower: '#E5483A' },
      route: [
        { x: -70, y: 110 }, { x: 170, y: 40 }, { spot: 1, rest: 3000 }, { x: 330, y: 70 }, { spot: 16, rest: 3000 },
        { x: 560, y: 150 }, { x: 640, y: 50 }, { x: 300, y: 30 }, { x: 120, y: 140 },
      ],
    },
    {
      colors: { upper: '#FFC21A', lower: '#F08A24' },
      route: [
        { x: 1270, y: 130 }, { x: 1000, y: 60 }, { spot: 5, rest: 3000 }, { x: 900, y: 90 }, { spot: 12, rest: 3000 },
        { x: 650, y: 150 }, { x: 560, y: 40 }, { x: 880, y: 30 }, { x: 1100, y: 150 },
      ],
    },
  ],
};

/** Turns a route into timed flight stops: speed from distance, a gentle bank toward the direction of travel. */
function planFlight(route: Waypoint[], spots: FlowerSpot[], msPerPixel: number): FlightStop[] {
  const points = route.map((w) =>
    'spot' in w
      ? { x: spots[w.spot].headX - BUTTERFLY_SIZE / 2, y: spots[w.spot].headY - BUTTERFLY_SIZE * 0.72, rest: w.rest }
      : { x: w.x, y: w.y, rest: 0 },
  );
  // Closed loop: the last leg flies back to the first point.
  return points.map((p, i) => {
    const prev = points[(i - 1 + points.length) % points.length];
    const dx = p.x - prev.x;
    const distance = Math.hypot(dx, p.y - prev.y);
    return {
      x: p.x,
      y: p.y,
      rotate: p.rest ? 0 : Math.max(-14, Math.min(14, dx / 20)),
      travel: Math.max(900, Math.round(distance * msPerPixel)),
      rest: p.rest || undefined,
    };
  });
}

/** One flower spot. Still, unless it is a newly earned heart: then it grows and blooms once. */
function HeartFlower({ kind, spot, bloomDelay }: { kind: GardenKind; spot: FlowerSpot; bloomDelay: number | null }) {
  const scale = useSharedValue(bloomDelay === null ? 1 : 0.1);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (bloomDelay === null) return;
    scale.set(0.1);
    scale.set(withDelay(
      bloomDelay,
      withSequence(withTiming(1.2, { duration: 1100, easing: Easing.out(Easing.back(1.6)) }), withTiming(1, { duration: 350 })),
    ));
    const timer = setTimeout(() => setBurst((n) => n + 1), bloomDelay + 900);
    return () => clearTimeout(timer);
  }, [bloomDelay, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const flower = <GardenFlower kind={kind} flower={spot.flower} earned={spot.earned} width={spot.width} height={spot.height} />;
  if (bloomDelay === null) {
    return <View style={{ position: 'absolute', left: spot.x, top: spot.y }}>{flower}</View>;
  }
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: spot.x, top: spot.y, transformOrigin: '50% 100%' }, style]}>{flower}</Animated.View>
      <SparkleBurst
        x={spot.headX}
        y={spot.headY}
        trigger={burst}
        colors={kind === 'fairy' ? ['#FFD36E', '#F06BA8', '#B57BEA', '#FFFFFF'] : ['#FFC21A', '#E5483A', '#F08A24', '#FFFFFF']}
        radius={spot.width}
        glint={kind === 'sunny'}
      />
    </>
  );
}

/** Speech bubble with the newest heart's note, shown while its flower blooms. */
function NoteBubble({ kind, title, text, visible }: { kind: GardenKind; title: string; text?: string; visible: boolean }) {
  const theme = gardenThemes[kind];
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (!visible) return;
    opacity.set(withDelay(
      BLOOM_FIRST_DELAY,
      withSequence(withTiming(1, { duration: 400 }), withTiming(1, { duration: 6000 }), withTiming(0, { duration: 600 })),
    ));
  }, [visible, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: 12 * (1 - opacity.value) }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.bubble, { left: kind === 'fairy' ? 300 : 430, shadowColor: theme.shadow }, style]}>
      <Txt weight="bold" size={17} color={theme.bubbleTitle}>{title}</Txt>
      {text ? <Txt size={15} color={theme.text}>{text}</Txt> : null}
    </Animated.View>
  );
}

/**
 * The child's heart garden: storybook scenery, one flower spot per heart of the goal, and
 * gentle life. Drawn on a 1200 × 400 design canvas and scaled to `width`.
 */
export function GardenScene({
  kind,
  heartProgress,
  bloomFrom,
  width,
  sign,
  note,
  accessibilityLabel,
}: {
  kind: GardenKind;
  heartProgress: number;
  /** Flowers with rank in [bloomFrom, heartProgress) play their bloom animation. */
  bloomFrom: number;
  width: number;
  sign: { count: string; toGo: string };
  note: { title: string; text?: string } | null;
  accessibilityLabel: string;
}) {
  const motion = !useReducedMotion();
  const theme = gardenThemes[kind];
  const spots = layoutGarden(kind, heartProgress);
  const extras = gardenExtras(heartProgress);
  const scale = width / GARDEN_WIDTH;
  const height = Math.round(GARDEN_HEIGHT * scale);
  const blooming = bloomFrom < heartProgress;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.frame, { width, height, shadowColor: theme.shadow }]}
    >
      <View style={[styles.canvas, { left: (width - GARDEN_WIDTH) / 2, top: (height - GARDEN_HEIGHT) / 2, transform: [{ scale }] }]}>
        {kind === 'fairy' ? <FairyBackdrop tier2={extras.tier2} tier3={extras.tier3} /> : <SunnyBackdrop tier1={extras.tier1} />}

        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {spots.map((spot) => (
            <HeartFlower
              key={`${spot.index}-${spot.earned ? 'f' : 'b'}`}
              kind={kind}
              spot={spot}
              bloomDelay={spot.earned && spot.rank >= bloomFrom ? BLOOM_FIRST_DELAY + (spot.rank - bloomFrom) * BLOOM_STAGGER : null}
            />
          ))}
        </View>

        {kind === 'fairy' ? <FairyForeground /> : <SunnyForeground />}
        {kind === 'fairy' ? <FairyLife tier1={extras.tier1} motion={motion} /> : <SunnyLife tier2={extras.tier2} tier3={extras.tier3} motion={motion} />}
        {kind === 'fairy' ? <Snail motion={motion} /> : null}

        {FLIGHTS[kind].map((flight, i) => (
          <FlyingButterfly
            key={i}
            kind={kind}
            colors={flight.colors}
            stops={planFlight(flight.route, spots, kind === 'fairy' ? 8 : 7)}
            motion={motion}
            size={BUTTERFLY_SIZE}
          />
        ))}

        {/* The heart counter as part of the garden: a wooden signpost (sunny) or a plaque on ribbons (fairy). */}
        {kind === 'sunny' ? <View pointerEvents="none" style={styles.post} /> : null}
        {kind === 'fairy' ? (
          <>
            <View pointerEvents="none" style={[styles.ribbon, { left: 892 }]} />
            <View pointerEvents="none" style={[styles.ribbon, { left: 1052 }]} />
          </>
        ) : null}
        <View pointerEvents="none" style={[styles.sign, kind === 'sunny' ? styles.signSunny : styles.signFairy, { backgroundColor: theme.signBg, shadowColor: theme.shadow }]}>
          <View style={styles.signRow}>
            <Svg width={28} height={28} viewBox="0 0 24 24">
              <Path d={HEART_PATH} fill={kind === 'sunny' ? '#F0533E' : theme.heart} stroke={kind === 'sunny' ? theme.signText : 'none'} strokeWidth={1.6} />
            </Svg>
            <Txt weight="bold" size={32} color={theme.signText} style={{ lineHeight: 38 }}>{sign.count}</Txt>
          </View>
          <Txt weight="medium" size={17} color={theme.signAccent}>{sign.toGo}</Txt>
        </View>

        {note ? <NoteBubble kind={kind} title={note.title} text={note.text} visible={blooming} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 28,
    overflow: 'hidden',
    direction: 'ltr',
    alignSelf: 'center',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  canvas: { position: 'absolute', width: GARDEN_WIDTH, height: GARDEN_HEIGHT, direction: 'ltr' },
  sign: {
    position: 'absolute',
    top: 26,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 2,
    direction: 'rtl',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  signSunny: { left: 880, width: 260, borderRadius: 16, borderWidth: 4, borderColor: '#7A4626' },
  signFairy: { left: 852, top: 30, width: 242, borderRadius: 24, borderWidth: 2, borderColor: '#E6D3F7' },
  signRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  post: { position: 'absolute', left: 1003, top: 120, width: 14, height: 150, borderRadius: 4, backgroundColor: '#7A4626' },
  ribbon: { position: 'absolute', top: 0, width: 2, height: 34, backgroundColor: '#B57BEA' },
  bubble: {
    position: 'absolute',
    top: 22,
    maxWidth: 320,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    gap: 4,
    direction: 'rtl',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
});
