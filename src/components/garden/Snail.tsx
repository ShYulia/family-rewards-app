import { useCallback, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type EasingFunction,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useLoop } from './motion';

/** Drawn on a 52 × 38 box, seen from the side, head to the right, foot on the bottom edge. */
const W = 52;
const H = 38;
/** A little larger than the ladybug, still small and delicate. */
const SCALE = 1.1;
/** A snail's pace: about 12 design pixels a second. */
const MS_PER_PX = 85;
const TURN = 1600;
/** How long it stays tucked in its shell after a tap. */
const HIDE = 2800;

/** The soft foot and head, with a little smile. */
function Body() {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id="snail-body" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFEAF2" />
          <Stop offset="1" stopColor="#F6CADD" />
        </LinearGradient>
      </Defs>
      <Path
        d="M3 36 C3 32.5 8 30.5 14 30.5 L34 30.5 C37 30.5 38 26 39 21 C40 15 44 13 47 15 C50 17 50.5 22 49.5 27 C49 31 48 34 46 36 Z"
        fill="url(#snail-body)"
        stroke="#E9AFCB"
        strokeWidth={0.8}
      />
      {/* a shimmer along the foot */}
      <Path d="M8 34.6 C18 33.6 32 33.6 44 34.4" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={0.8} fill="none" strokeLinecap="round" />
      <Circle cx={43.6} cy={23.4} r={1.7} fill="#F7A8CB" opacity={0.85} />
      <Path d="M45.4 25.2 Q47 26.8 48.6 25.2" stroke="#C77DA3" strokeWidth={0.9} fill="none" strokeLinecap="round" />
      <Path d="M49 27.6 L51.4 29" stroke="#E9AFCB" strokeWidth={1.1} strokeLinecap="round" />
    </Svg>
  );
}

/** A spiral of soft rainbow bands: butter yellow at the heart, pink, then lavender. */
const SPIRAL = 'M23.5 18.5 a1.5 1.5 0 0 1 -3 0 a3 3 0 0 1 6 0 a4.5 4.5 0 0 1 -9 0 a6 6 0 0 1 12 0 a7.5 7.5 0 0 1 -15 0 a9 9 0 0 1 18 0 a10.5 10.5 0 0 1 -21 0';

function Shell() {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <RadialGradient id="snail-shell" cx="0.52" cy="0.5" r="0.55">
          <Stop offset="0" stopColor="#FFF2B8" />
          <Stop offset="0.32" stopColor="#F7A8CB" />
          <Stop offset="0.7" stopColor="#D2B4F2" />
          <Stop offset="1" stopColor="#B996E8" />
        </RadialGradient>
      </Defs>
      <Circle cx={22} cy={18.5} r={12.5} fill="url(#snail-shell)" stroke="#B996E8" strokeWidth={0.8} />
      <Path d={SPIRAL} stroke="#B5E2C8" strokeWidth={1.8} fill="none" strokeLinecap="round" opacity={0.85} />
      <Path d={SPIRAL} stroke="#FFFFFF" strokeWidth={0.9} fill="none" strokeLinecap="round" />
      <Ellipse cx={16} cy={10.5} rx={3.6} ry={1.8} fill="#FFFFFF" opacity={0.55} transform="rotate(-32 16 10.5)" />
      <Circle cx={28.5} cy={10} r={0.9} fill="#FFFFFF" opacity={0.9} />
      <Circle cx={30.5} cy={25} r={0.7} fill="#FFFFFF" opacity={0.8} />
    </Svg>
  );
}

const STALK_W = 8;
const STALK_H = 14;

/** One eye stalk, drawn up from its base at the bottom middle of an 8 × 14 box. */
function Stalk({ back = false }: { back?: boolean }) {
  return (
    <Svg width={STALK_W} height={STALK_H} viewBox={`0 0 ${STALK_W} ${STALK_H}`}>
      <Path d="M4 14 Q3 8.5 4 3.2" stroke={back ? '#EDB3CD' : '#F2BCD4'} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Circle cx={4} cy={2.6} r={2.3} fill={back ? '#6E5880' : '#5A4466'} />
      <Circle cx={4.7} cy={2} r={0.75} fill="#FFFFFF" />
    </Svg>
  );
}

/**
 * Eye stalk that sways gently: while crawling it leans forward with a small sway; while resting it
 * looks around a little more. It shrinks into the head when the snail tucks in.
 */
function EyeStalk({ baseX, baseY, sway, moving, tucked, lean, back }: {
  baseX: number;
  baseY: number;
  sway: SharedValue<number>;
  moving: SharedValue<number>;
  tucked: SharedValue<number>;
  lean: number;
  back?: boolean;
}) {
  const style = useAnimatedStyle(() => {
    const s = sway.value - 0.5;
    const rotate = lean + moving.value * (12 + 8 * s) + (1 - moving.value) * 34 * s;
    return { transform: [{ rotate: `${rotate}deg` }, { scaleY: (0.94 + 0.12 * sway.value) * (1 - 0.88 * tucked.value) }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: baseX - STALK_W / 2, top: baseY - STALK_H, width: STALK_W, height: STALK_H, transformOrigin: '50% 100%' }, style]}>
      <Stalk back={back} />
    </Animated.View>
  );
}

/** The snail drawing: a softly stretching foot, swaying eye stalks and its shell riding on top. */
function SnailFigure({ motion, moving, tucked }: { motion: boolean; moving: SharedValue<number>; tucked: SharedValue<number> }) {
  const crawl = useLoop(1400, { motion, reverse: true });
  const swayBack = useLoop(2400, { motion, reverse: true, rest: 0.5 });
  const swayFront = useLoop(3100, { motion, reverse: true, delay: 700, rest: 0.5 });

  // The foot stretches a little from the tail as it glides, and pulls in under the shell when tucked.
  const stretch = useAnimatedStyle(() => ({
    transform: [{ scaleX: (1 + 0.06 * moving.value * crawl.value) * (1 - 0.34 * tucked.value) }],
  }));
  const shell = useAnimatedStyle(() => ({
    transform: [
      { translateY: -1 * moving.value * crawl.value + 1.5 * tucked.value },
      { rotate: `${(crawl.value - 0.5) * 2.4 * moving.value}deg` },
    ],
  }));

  return (
    <View style={{ width: W, height: H }} pointerEvents="none">
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '6% 100%' }, stretch]}>
        <EyeStalk baseX={43.2} baseY={16.5} sway={swayBack} moving={moving} tucked={tucked} lean={-6} back />
        <EyeStalk baseX={46.6} baseY={17} sway={swayFront} moving={moving} tucked={tucked} lean={4} />
        <Body />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '42% 80%' }, shell]}>
        <Shell />
      </Animated.View>
    </View>
  );
}

/** A spot on the ground (where its foot touches, design pixels) and how long it rests there. */
interface Spot {
  x: number;
  y: number;
  rest: number;
}

/**
 * Crawls between the middle and front flower rows, from beside the pond to the right side and
 * back, resting now and then. Turns around only while resting.
 */
const ROUTE: Spot[] = [
  { x: 450, y: 358, rest: 3000 },
  { x: 545, y: 352, rest: 0 },
  { x: 620, y: 358, rest: 4200 },
  { x: 715, y: 350, rest: 0 },
  { x: 820, y: 356, rest: 3600 },
  { x: 930, y: 350, rest: 4000 },
  { x: 860, y: 366, rest: 0 },
  { x: 740, y: 368, rest: 3800 },
  { x: 600, y: 366, rest: 0 },
  { x: 500, y: 364, rest: 3400 },
];

interface Point {
  x: number;
  y: number;
  rest: number;
}

/** Leg i: rest at `from`, then crawl to `to`, facing the way it goes. Points are the figure's top-left. */
interface Leg {
  from: Point;
  to: Point;
  travel: number;
  face: number;
  easing: EasingFunction;
}

const glide = Easing.inOut(Easing.sin);
const setOff = Easing.in(Easing.sin);
const arrive = Easing.out(Easing.sin);

const topLeft = (s: Spot): Point => ({ x: s.x - W / 2, y: s.y - H, rest: s.rest });

const LEGS: Leg[] = ROUTE.map((spot, i) => {
  const from = topLeft(spot);
  const to = topLeft(ROUTE[(i + 1) % ROUTE.length]);
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  return {
    from,
    to,
    travel: Math.max(1500, Math.round(distance * MS_PER_PX)),
    face: to.x < from.x ? -1 : 1,
    // ease in where it sets off from a rest, ease out where it arrives at one, glide through the others
    easing: from.rest && to.rest ? glide : from.rest ? setOff : to.rest ? arrive : Easing.linear,
  };
});

function legsFrom(start: number): Leg[] {
  const n = LEGS.length;
  return Array.from({ length: n }, (_, k) => LEGS[(start + k) % n]);
}

/** Position along the route, starting at leg `start`. */
function positionLoop(start: number, pick: (p: Point) => number) {
  const steps: number[] = [];
  for (const leg of legsFrom(start)) {
    if (leg.from.rest) steps.push(withTiming(pick(leg.from), { duration: leg.from.rest }));
    steps.push(withTiming(pick(leg.to), { duration: leg.travel, easing: leg.easing }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/** 0 while resting, 1 while crawling, with soft changes in between. */
function movingLoop(start: number) {
  const steps: number[] = [];
  for (const leg of legsFrom(start)) {
    if (leg.from.rest) steps.push(withTiming(0, { duration: 500 }), withTiming(0, { duration: leg.from.rest - 500 }), withTiming(1, { duration: 600 }), withTiming(1, { duration: leg.travel - 600 }));
    else steps.push(withTiming(1, { duration: leg.travel }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/** Turns around slowly during a rest, before setting off the other way. */
function faceLoop(start: number) {
  const steps: number[] = [];
  for (const leg of legsFrom(start)) {
    if (leg.from.rest) steps.push(withTiming(leg.face, { duration: TURN, easing: glide }), withTiming(leg.face, { duration: leg.from.rest - TURN + leg.travel }));
    else steps.push(withTiming(leg.face, { duration: leg.travel }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/** The leg the snail is on: going the way it faces, with x between the leg's ends. */
function currentLeg(x: number, dir: number): number {
  const i = LEGS.findIndex((leg) => {
    const legDir = leg.to.x < leg.from.x ? -1 : 1;
    return legDir === dir && x >= Math.min(leg.from.x, leg.to.x) && x <= Math.max(leg.from.x, leg.to.x);
  });
  return i < 0 ? 0 : i;
}

/**
 * Naomi's crawling garden companion (as Arbel has her ladybug): a small pastel snail with a
 * rainbow spiral shell. It glides slowly between the flowers, stops now and then to look around
 * with its eye stalks, and turns around at the ends. Tap it and it tucks into its shell for a
 * moment, then peeks out and carries on. Still, resting beside the pond, with animations off.
 */
export function Snail({ motion }: { motion: boolean }) {
  const start = LEGS[0].from;
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const face = useSharedValue(1);
  const moving = useSharedValue(0);
  const tucked = useSharedValue(0);

  const stop = useCallback(() => {
    cancelAnimation(x);
    cancelAnimation(y);
    cancelAnimation(face);
    cancelAnimation(moving);
    cancelAnimation(tucked);
  }, [x, y, face, moving, tucked]);

  useEffect(() => {
    if (!motion) {
      stop();
      x.set(start.x);
      y.set(start.y);
      face.set(1);
      moving.set(0);
      tucked.set(0);
      return;
    }
    x.set(positionLoop(0, (p) => p.x));
    y.set(positionLoop(0, (p) => p.y));
    face.set(faceLoop(0));
    moving.set(movingLoop(0));
    return stop;
  }, [motion, stop, start.x, start.y, x, y, face, moving, tucked]);

  function tuckIn() {
    if (!motion) return;
    const cx = x.get();
    const cy = y.get();
    const i = currentLeg(cx, face.get() < 0 ? -1 : 1);
    const leg = LEGS[i];
    const next = (i + 1) % LEGS.length;
    const rest = Math.max(800, Math.round(Math.hypot(leg.to.x - cx, leg.to.y - cy) * MS_PER_PX));
    stop();
    tucked.set(withSequence(
      withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: HIDE - 260 - 900 }),
      withTiming(0, { duration: 900, easing: glide }),
    ));
    // Stay put while tucked in, then finish the current leg and carry on along the route.
    const resume = (here: number, there: number, loop: number) =>
      withSequence(withTiming(here, { duration: HIDE }), withTiming(there, { duration: rest, easing: leg.to.rest ? glide : setOff }), loop);
    x.set(resume(cx, leg.to.x, positionLoop(next, (p) => p.x)));
    y.set(resume(cy, leg.to.y, positionLoop(next, (p) => p.y)));
    face.set(withSequence(withTiming(leg.face, { duration: 400 }), withTiming(leg.face, { duration: HIDE - 400 + rest }), faceLoop(next)));
    moving.set(withSequence(withTiming(0, { duration: 200 }), withTiming(0, { duration: HIDE - 200 }), withTiming(1, { duration: 600 }), withTiming(1, { duration: rest - 600 }), movingLoop(next)));
  }

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scaleX: face.value * SCALE }, { scaleY: SCALE }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Pressable onPress={tuckIn} hitSlop={16} accessible={false}>
        <SnailFigure motion={motion} moving={moving} tucked={tucked} />
      </Pressable>
    </Animated.View>
  );
}
