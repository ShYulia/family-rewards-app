import { useCallback, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { GardenKind } from '@/lib/garden';
import { ButterflyBody, Wing, type WingColors } from './art';
import { useLoop } from './motion';

/** Butterflies are drawn 60 × 50 and shown at this many design pixels wide. */
const ASPECT = 50 / 60;

/** A butterfly whose two wings flap on their own; slower, softer flaps while `landed` is 1. */
function ButterflyFigure({ kind, colors, size, landed, motion }: { kind: GardenKind; colors: WingColors; size: number; landed?: SharedValue<number>; motion: boolean }) {
  const width = size;
  const height = Math.round(size * ASPECT);
  const fast = useLoop(kind === 'sunny' ? 110 : 140, { motion, reverse: true });
  const slow = useLoop(1300, { motion, reverse: true });
  const flap = () => {
    'worklet';
    const l = landed ? landed.value : 0;
    return 1 - ((1 - l) * 0.75 * fast.value + l * 0.4 * slow.value);
  };
  const left = useAnimatedStyle(() => ({ transform: [{ scaleX: flap() }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ scaleX: flap() }] }));
  return (
    <View style={{ width, height }} pointerEvents="none">
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: width / 2, height, transformOrigin: '100% 50%' }, left]}>
        <Wing kind={kind} side="left" colors={colors} width={width / 2} height={height} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: width / 2, top: 0, width: width / 2, height, transformOrigin: '0% 50%' }, right]}>
        <Wing kind={kind} side="right" colors={colors} width={width / 2} height={height} />
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, top: 0 }}>
        <ButterflyBody kind={kind} width={width} height={height} />
      </View>
    </View>
  );
}

/** One stop of a flight: fly to (x, y) in `travel` ms, then optionally sit there for `rest` ms. */
export interface FlightStop {
  x: number;
  y: number;
  rotate: number;
  travel: number;
  rest?: number;
}

const flightEasing = Easing.inOut(Easing.sin);

function loopOf(stops: FlightStop[], pick: (s: FlightStop) => number) {
  const steps: number[] = [];
  for (const s of stops) {
    steps.push(withTiming(pick(s), { duration: s.travel, easing: flightEasing }));
    if (s.rest) steps.push(withTiming(pick(s), { duration: s.rest }));
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/** 1 while sitting on a flower, 0 while flying; same total duration as the position loops. */
function landedLoop(stops: FlightStop[]) {
  const steps: number[] = [];
  for (const s of stops) {
    const lift = Math.min(200, s.travel - 1);
    steps.push(withTiming(0, { duration: lift }), withTiming(0, { duration: s.travel - lift }));
    if (s.rest) {
      const settle = Math.min(200, s.rest - 1);
      steps.push(withTiming(1, { duration: settle }), withTiming(1, { duration: s.rest - settle }));
    }
  }
  return withRepeat(withSequence(...steps), -1, false);
}

/**
 * A butterfly flying a closed loop through the garden, landing on flowers on the way.
 * Tapping it makes it dart away, then it carries on with its loop.
 */
export function FlyingButterfly({ kind, colors, stops, motion, size = 56 }: { kind: GardenKind; colors: WingColors; stops: FlightStop[]; motion: boolean; size?: number }) {
  const resting = stops.find((s) => s.rest) ?? stops[0];
  const x = useSharedValue(stops[0].x);
  const y = useSharedValue(stops[0].y);
  const rotate = useSharedValue(stops[0].rotate);
  const landed = useSharedValue(0);
  const plan = JSON.stringify(stops);

  const fly = useCallback(
    (lead?: { x: number; y: number; rotate: number; duration: number }) => {
      const route: FlightStop[] = JSON.parse(plan);
      const ease = { duration: lead?.duration ?? 0, easing: Easing.out(Easing.quad) };
      x.set(lead ? withSequence(withTiming(lead.x, ease), loopOf(route, (s) => s.x)) : loopOf(route, (s) => s.x));
      y.set(lead ? withSequence(withTiming(lead.y, ease), loopOf(route, (s) => s.y)) : loopOf(route, (s) => s.y));
      rotate.set(lead ? withSequence(withTiming(lead.rotate, ease), loopOf(route, (s) => s.rotate)) : loopOf(route, (s) => s.rotate));
      landed.set(lead ? withSequence(withTiming(0, { duration: 120 }), withTiming(0, { duration: lead.duration - 120 }), landedLoop(route)) : landedLoop(route));
    },
    [plan, x, y, rotate, landed],
  );

  useEffect(() => {
    if (!motion) {
      x.set(resting.x);
      y.set(resting.y);
      rotate.set(0);
      landed.set(1);
      return;
    }
    fly();
    return () => {
      cancelAnimation(x);
      cancelAnimation(y);
      cancelAnimation(rotate);
      cancelAnimation(landed);
    };
  }, [motion, fly, resting.x, resting.y, x, y, rotate, landed]);

  function dart() {
    if (!motion) return;
    const goLeft = x.get() > 600;
    fly({ x: x.get() + (goLeft ? -320 : 320), y: Math.max(-20, y.get() - 150), rotate: goLeft ? -22 : 22, duration: 900 });
  }

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${rotate.value}deg` }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Pressable onPress={dart} hitSlop={16} accessible={false}>
        <ButterflyFigure kind={kind} colors={colors} size={size} landed={landed} motion={motion} />
      </Pressable>
    </Animated.View>
  );
}

/**
 * Celebration butterfly: bursts out of the centre, curves through (mx, my) to (dx, dy) and fades,
 * then repeats every `cycle` ms while the celebration is open.
 */
export function BurstButterfly({
  kind,
  colors,
  dx,
  dy,
  mx,
  my,
  rotate = 0,
  delay,
  size,
  motion,
  cycle = 7000,
  flight = 3200,
}: {
  kind: GardenKind;
  colors: WingColors;
  dx: number;
  dy: number;
  mx: number;
  my: number;
  rotate?: number;
  delay: number;
  size: number;
  motion: boolean;
  cycle?: number;
  flight?: number;
}) {
  const p = useSharedValue(motion ? 0 : 0.45);
  useEffect(() => {
    if (!motion) {
      p.set(0.45);
      return;
    }
    p.set(0);
    p.set(withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: flight, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: cycle - flight }),
          withTiming(0, { duration: 0 }),
        ),
        -1,
        false,
      ),
    ));
    return () => cancelAnimation(p);
  }, [motion, delay, cycle, flight, p]);

  const style = useAnimatedStyle(() => {
    const t = p.value;
    const tx = t < 0.45 ? interpolate(t, [0, 0.45], [0, mx]) : interpolate(t, [0.45, 1], [mx, dx]);
    const ty = t < 0.45 ? interpolate(t, [0, 0.45], [0, my]) : interpolate(t, [0.45, 1], [my, dy]);
    return {
      opacity: interpolate(t, [0, 0.06, 0.85, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: tx - size / 2 },
        { translateY: ty - (size * ASPECT) / 2 },
        { rotate: `${interpolate(t, [0, 0.45, 1], [0, rotate, 0])}deg` },
        { scale: interpolate(t, [0, 0.45, 1], [0.3, 1, 1.1]) },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <ButterflyFigure kind={kind} colors={colors} size={size} motion={motion} />
    </Animated.View>
  );
}
