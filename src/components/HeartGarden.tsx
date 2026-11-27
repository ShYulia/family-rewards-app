import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { colors } from '@/theme';
import { Heart } from './Art';

/**
 * The jar of hearts: `total` slots, `filled` of them coloured in. A newly arrived heart
 * pops in with a gentle bounce.
 */
export function HeartGarden({
  filled,
  total,
  size = 40,
  columns = 5,
}: {
  filled: number;
  total: number;
  size?: number;
  columns?: number;
}) {
  // Remember the previous count in state (React's "adjust state on prop change" pattern),
  // so the newest heart can pop in.
  const [previous, setPrevious] = useState(filled);
  const [popIndex, setPopIndex] = useState(-1);
  if (filled !== previous) {
    setPrevious(filled);
    setPopIndex(filled > previous ? filled - 1 : -1);
  }

  const gap = Math.round(size * 0.22);
  return (
    <View style={[styles.grid, { width: columns * size + (columns - 1) * gap, gap }]}>
      {Array.from({ length: total }, (_, i) => (
        <HeartSlot key={i} size={size} filled={i < filled} pop={i === popIndex} />
      ))}
    </View>
  );
}

function HeartSlot({ size, filled, pop }: { size: number; filled: boolean; pop: boolean }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (pop) {
      scale.value = withSequence(withTiming(0.2, { duration: 0 }), withSpring(1.25, { damping: 6 }), withSpring(1));
    }
  }, [pop, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <Heart size={size} filled={filled} color={filled ? colors.heart : colors.heartEmpty} />
    </Animated.View>
  );
}

/** Compact progress bar for parent cards. */
export function HeartBar({ filled, total }: { filled: number; total: number }) {
  const pct = Math.min(1, total > 0 ? filled / total : 0);
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center' },
  barTrack: { height: 12, borderRadius: 6, backgroundColor: colors.heartSoft, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6, backgroundColor: colors.heart },
});
