import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { GLINT_PATH, STAR_PATH } from './art';

/**
 * A shared value looping 0 → 1 (and back when `reverse`). When motion is off (Android "Remove
 * animations"), it stays at `rest` and nothing runs.
 */
export function useLoop(
  duration: number,
  { motion, reverse = false, delay = 0, rest = 0, linear = false }: { motion: boolean; reverse?: boolean; delay?: number; rest?: number; linear?: boolean },
): SharedValue<number> {
  const value = useSharedValue(rest);
  useEffect(() => {
    if (!motion) {
      value.set(rest);
      return;
    }
    value.set(0);
    value.set(withDelay(
      delay,
      withRepeat(withTiming(1, { duration, easing: linear ? Easing.linear : Easing.inOut(Easing.sin) }), -1, reverse),
    ));
    return () => cancelAnimation(value);
  }, [duration, motion, reverse, delay, rest, linear, value]);
  return value;
}

/** A star (fairy) or glint (sunny) that softly fades in and out. */
export function Twinkle({
  x,
  y,
  size,
  color,
  motion,
  delay = 0,
  glint = false,
  period = 3200,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  motion: boolean;
  delay?: number;
  glint?: boolean;
  period?: number;
}) {
  const t = useLoop(period / 2, { motion, reverse: true, delay, rest: 0.7 });
  const style = useAnimatedStyle(() => ({ opacity: 0.15 + 0.85 * t.value, transform: [{ scale: 0.55 + 0.45 * t.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Path d={glint ? GLINT_PATH : STAR_PATH} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** Gently drifts its children sideways (clouds). */
export function Drift({ x, y, distance, period, motion, children }: { x: number; y: number; distance: number; period: number; motion: boolean; children: ReactNode }) {
  const t = useLoop(period, { motion, reverse: true });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -distance / 2 + distance * t.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y }, style]}>
      {children}
    </Animated.View>
  );
}

const BURST_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

/** A one-shot puff of sparkles, played each time `trigger` increases. */
export function SparkleBurst({ x, y, trigger, colors, radius = 60, size = 16, glint = false }: { x: number; y: number; trigger: number; colors: string[]; radius?: number; size?: number; glint?: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    p.set(0);
    p.set(withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) }));
  }, [trigger, p]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>
      {BURST_ANGLES.map((angle, i) => (
        <BurstStar key={i} angle={angle} p={p} radius={radius} size={size} color={colors[i % colors.length]} glint={glint} />
      ))}
    </View>
  );
}

function BurstStar({ angle, p, radius, size, color, glint }: { angle: number; p: SharedValue<number>; radius: number; size: number; color: string; glint: boolean }) {
  const dx = Math.cos(angle) * radius;
  const dy = Math.sin(angle) * radius;
  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 || p.value === 1 ? 0 : 1 - p.value,
    transform: [{ translateX: dx * p.value - size / 2 }, { translateY: dy * p.value - size / 2 }, { scale: 0.4 + p.value }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Path d={glint ? GLINT_PATH : STAR_PATH} fill={color} />
      </Svg>
    </Animated.View>
  );
}
