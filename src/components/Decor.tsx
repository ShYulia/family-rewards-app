import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from '@/theme';
import { Butterfly, Flower, Heart } from './Art';

/** A few softly floating butterflies, flowers and hearts behind the content. */
const ITEMS = [
  { kind: 'butterfly', top: '2%', left: '38%', size: 40, delay: 0 },
  { kind: 'flower', top: '30%', left: '4%', size: 30, delay: 600 },
  { kind: 'heart', top: '52%', left: '88%', size: 20, delay: 1200 },
  { kind: 'flower', top: '74%', left: '70%', size: 36, delay: 300 },
  { kind: 'butterfly', top: '86%', left: '10%', size: 34, delay: 900 },
] as const;

function Floating({ children, delay }: { children: React.ReactNode; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 3800, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -8 * t.value }, { rotate: `${-6 + 12 * t.value}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function FloatingDecor() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {ITEMS.map((item, i) => (
        <View key={i} style={{ position: 'absolute', top: item.top, left: item.left, opacity: 0.45 }}>
          <Floating delay={item.delay}>
            {item.kind === 'butterfly' ? (
              <Butterfly size={item.size} wing={i % 2 ? colors.rose : colors.lavender} wingLow={i % 2 ? colors.peach : colors.sky} />
            ) : item.kind === 'flower' ? (
              <Flower size={item.size} petal={i % 2 ? colors.mint : colors.rose} />
            ) : (
              <Heart size={item.size} color={colors.rose} />
            )}
          </Floating>
        </View>
      ))}
    </View>
  );
}
