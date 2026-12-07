import { useCallback, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { useLoop } from './motion';

/** Drawn on a 64 × 48 box, body along the middle, head to the right (seen from above). */
const W = 64;
const H = 48;
const MID = H / 2;
/** Shown a little larger than drawn; still smaller than the butterflies' wingspan. */
const SCALE = 1.2;

/** One wing pointing up from the body's root (x, MID). Lower wings are this, mirrored. */
function WingShape({ id, x, length, sweep, colors, lower = false }: { id: string; x: number; length: number; sweep: number; colors: [string, string, string]; lower?: boolean }) {
  const tipX = x + sweep;
  const tipY = MID - length;
  return (
    <Svg width={W} height={MID} viewBox={`0 0 ${W} ${MID}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0.3" y2="0">
          <Stop offset="0" stopColor={colors[0]} stopOpacity={0.85} />
          <Stop offset="0.55" stopColor={colors[1]} stopOpacity={0.65} />
          <Stop offset="1" stopColor={colors[2]} stopOpacity={0.75} />
        </LinearGradient>
      </Defs>
      <G transform={lower ? `translate(0 ${MID}) scale(1 -1)` : undefined}>
      <Path
        d={`M${x - 2} ${MID} C${x - 7} ${MID - length * 0.55} ${tipX - 7} ${tipY + 2} ${tipX} ${tipY} C${tipX + 6} ${tipY + 1} ${x + 7} ${MID - length * 0.45} ${x + 3} ${MID} Z`}
        fill={`url(#${id})`}
        stroke="#FFFFFF"
        strokeOpacity={0.9}
        strokeWidth={0.8}
      />
      {/* a single soft vein and a tiny wing spot, like a real dragonfly */}
      <Path d={`M${x} ${MID - 1} Q${x + sweep * 0.3} ${MID - length * 0.55} ${tipX - 0.5} ${tipY + 2}`} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={0.6} fill="none" />
      <Ellipse cx={tipX - 0.6} cy={tipY + 3.5} rx={1.3} ry={2} fill={colors[2]} opacity={0.9} />
      </G>
    </Svg>
  );
}

const FORE: [string, string, string] = ['#C9EED9', '#CFE3FA', '#F7A8CB'];
const HIND: [string, string, string] = ['#CFE3FA', '#DCC7F5', '#F48FB9'];

/**
 * A wing pair (upper + mirrored lower) that shimmers: a quick, small flutter while flying and a
 * slower one while hovering. Fore and hind wings beat out of step, as dragonflies do.
 */
function WingPair({
  id,
  x,
  length,
  sweep,
  colors,
  fast,
  slow,
  flying,
  offBeat = false,
}: {
  id: string;
  x: number;
  length: number;
  sweep: number;
  colors: [string, string, string];
  fast: SharedValue<number>;
  slow: SharedValue<number>;
  flying: SharedValue<number>;
  offBeat?: boolean;
}) {
  const fold = () => {
    'worklet';
    const f = offBeat ? 1 - fast.value : fast.value;
    const s = offBeat ? 1 - slow.value : slow.value;
    // flying: quick, deeper beats; hovering: a slower, lighter shimmer
    return 1 - (flying.value * 0.42 * f + (1 - flying.value) * 0.22 * s);
  };
  const up = useAnimatedStyle(() => ({ transform: [{ scaleY: fold() }] }));
  const down = useAnimatedStyle(() => ({ transform: [{ scaleY: fold() }] }));
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: MID, transformOrigin: '50% 100%' }, up]}>
        <WingShape id={`${id}u`} x={x} length={length} sweep={sweep} colors={colors} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: MID, width: W, height: MID, transformOrigin: '50% 0%' }, down]}>
        <WingShape id={`${id}d`} x={x} length={length} sweep={sweep} colors={colors} lower />
      </Animated.View>
    </>
  );
}

function Body() {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id="dragonfly-body" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#B57BEA" />
          <Stop offset="0.6" stopColor="#6FC7C9" />
          <Stop offset="1" stopColor="#4FB3A5" />
        </LinearGradient>
      </Defs>
      {/* long slender tail with little segments */}
      <Path d={`M4 ${MID} C14 ${MID - 1.6} 30 ${MID - 2} 40 ${MID - 1.6} L40 ${MID + 1.6} C30 ${MID + 2} 14 ${MID + 1.6} 4 ${MID} Z`} fill="url(#dragonfly-body)" />
      <G stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.6}>
        {[12, 18, 24, 30].map((sx) => (
          <Path key={sx} d={`M${sx} ${MID - 1.4} L${sx} ${MID + 1.4}`} />
        ))}
      </G>
      <Ellipse cx={44} cy={MID} rx={6} ry={3.4} fill="#4FB3A5" />
      <Circle cx={52} cy={MID} r={4.2} fill="#5BC0B4" />
      {/* big friendly eyes */}
      <Circle cx={53.5} cy={MID - 2.6} r={2.4} fill="#3E2F48" />
      <Circle cx={53.5} cy={MID + 2.6} r={2.4} fill="#3E2F48" />
      <Circle cx={54.3} cy={MID - 3.2} r={0.8} fill="#FFFFFF" />
      <Circle cx={54.3} cy={MID + 2} r={0.8} fill="#FFFFFF" />
    </Svg>
  );
}

/** The dragonfly drawing with its four fluttering wings. `flying` is 1 in flight, 0 hovering. */
function DragonflyFigure({ motion, flying }: { motion: boolean; flying: SharedValue<number> }) {
  const fast = useLoop(70, { motion, reverse: true, linear: true });
  const slow = useLoop(180, { motion, reverse: true });
  return (
    <View style={{ width: W, height: H }} pointerEvents="none">
      <WingPair id="dragonfly-hind" x={36} length={21} sweep={-6} colors={HIND} fast={fast} slow={slow} flying={flying} offBeat />
      <WingPair id="dragonfly-fore" x={43} length={22} sweep={-2} colors={FORE} fast={fast} slow={slow} flying={flying} />
      <Body />
    </View>
  );
}

/** Where it hovers (design pixels, top-left of the figure) and for how long. */
interface Hover {
  x: number;
  y: number;
  hover: number;
}

/**
 * Mostly hovers near the pond and darts between nearby spots; now and then takes a longer
 * flight across the meadow and comes back. Kept to the left half, away from the sign.
 */
const ROUTE: Hover[] = [
  { x: 372, y: 292, hover: 4200 },
  { x: 430, y: 236, hover: 2600 },
  { x: 350, y: 186, hover: 3000 },
  { x: 210, y: 226, hover: 3400 },
  { x: 372, y: 292, hover: 3800 },
  { x: 520, y: 150, hover: 900 }, // the occasional longer flight
  { x: 700, y: 110, hover: 2400 },
  { x: 560, y: 210, hover: 2200 },
];

const dartEasing = Easing.inOut(Easing.quad);

/** Leg i: hover at ROUTE[i], then dart to ROUTE[i + 1] (wrapping around), facing the way it goes. */
interface Leg {
  from: Hover;
  to: Hover;
  travel: number;
  face: number;
}

function legsOf(route: Hover[]): Leg[] {
  return route.map((from, i) => {
    const to = route[(i + 1) % route.length];
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    return { from, to, travel: Math.max(500, Math.round(distance * 3.2)), face: to.x < from.x ? -1 : 1 };
  });
}

const LEGS = legsOf(ROUTE);

/** Position along the route: hold while hovering, then dart to the next spot. */
function positionLoop(pick: (h: Hover) => number) {
  const steps: number[] = [];
  for (const leg of LEGS) {
    steps.push(withTiming(pick(leg.from), { duration: leg.from.hover }), withTiming(pick(leg.to), { duration: leg.travel, easing: dartEasing }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/** 0 while hovering, 1 while darting, with a short ease in between. */
function flyingLoop() {
  const steps: number[] = [];
  for (const leg of LEGS) {
    steps.push(withTiming(0, { duration: 250 }), withTiming(0, { duration: leg.from.hover - 250 }), withTiming(1, { duration: 120 }), withTiming(1, { duration: leg.travel - 120 }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/** Turns to face the next spot just before darting off. */
function faceLoop() {
  const steps: number[] = [];
  for (const leg of LEGS) {
    steps.push(withTiming(leg.face, { duration: 160 }), withTiming(leg.face, { duration: leg.from.hover - 160 + leg.travel }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/**
 * A small dragonfly for Naomi's fairy garden: delicate shimmering wings, a gentle hovering bob,
 * quick darts between spots near the pond and now and then a longer flight. Tap it and it zips
 * off, then carries on. Still (hovering over the pond) when animations are turned off.
 */
export function Dragonfly({ motion }: { motion: boolean }) {
  const start = ROUTE[0];
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const face = useSharedValue(1);
  const flying = useSharedValue(0);
  const bob = useLoop(1400, { motion, reverse: true, rest: 0.5 });

  const fly = useCallback(
    (zip?: { x: number; y: number; face: number }) => {
      if (!zip) {
        x.set(positionLoop((h) => h.x));
        y.set(positionLoop((h) => h.y));
        face.set(faceLoop());
        flying.set(flyingLoop());
        return;
      }
      // Zip away, hover a moment, fly back to the start of the route and carry on.
      const out = 450;
      const pause = 1400;
      const back = Math.max(700, Math.round(Math.hypot(zip.x - start.x, zip.y - start.y) * 3.2));
      const backFace = start.x < zip.x ? -1 : 1;
      const via = (target: number, home: number, loop: number) =>
        withSequence(
          withTiming(target, { duration: out, easing: Easing.out(Easing.quad) }),
          withTiming(target, { duration: pause }),
          withTiming(home, { duration: back, easing: dartEasing }),
          loop,
        );
      x.set(via(zip.x, start.x, positionLoop((h) => h.x)));
      y.set(via(zip.y, start.y, positionLoop((h) => h.y)));
      face.set(withSequence(
        withTiming(zip.face, { duration: 120 }),
        withTiming(zip.face, { duration: out + pause - 280 }),
        withTiming(backFace, { duration: 160 }),
        withTiming(backFace, { duration: back }),
        faceLoop(),
      ));
      flying.set(withSequence(
        withTiming(1, { duration: out }),
        withTiming(0, { duration: 250 }),
        withTiming(0, { duration: pause - 250 }),
        withTiming(1, { duration: back }),
        flyingLoop(),
      ));
    },
    [x, y, face, flying, start.x, start.y],
  );

  useEffect(() => {
    if (!motion) {
      x.set(start.x);
      y.set(start.y);
      face.set(1);
      flying.set(0);
      return;
    }
    // Begin hovering over the pond, then follow the route.
    fly();
    return () => {
      cancelAnimation(x);
      cancelAnimation(y);
      cancelAnimation(face);
      cancelAnimation(flying);
    };
  }, [motion, fly, start.x, start.y, x, y, face, flying]);

  function zip() {
    if (!motion) return;
    const goLeft = x.get() > 380;
    fly({ x: Math.max(40, Math.min(760, x.get() + (goLeft ? -220 : 220))), y: Math.max(60, y.get() - 90), face: goLeft ? -1 : 1 });
  }

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      // hovering bobs a little more than flying
      { translateY: y.value + (bob.value - 0.5) * (6 - 3 * flying.value) },
      { rotate: `${(bob.value - 0.5) * 4}deg` },
      { scaleX: face.value * SCALE },
      { scaleY: SCALE },
    ],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Pressable onPress={zip} hitSlop={14} accessible={false}>
        <DragonflyFigure motion={motion} flying={flying} />
      </Pressable>
    </Animated.View>
  );
}
