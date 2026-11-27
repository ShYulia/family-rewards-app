import { useEffect } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { t } from '@/i18n';
import { colors, radius, shadow } from '@/theme';
import { Butterfly, Flower, Heart } from './Art';
import { Button, Txt } from './Ui';

const PIECES = Array.from({ length: 18 }, (_, i) => ({
  kind: i % 3 === 0 ? 'butterfly' : i % 3 === 1 ? 'heart' : 'flower',
  x: (i * 37) % 100,
  delay: (i * 140) % 1400,
  size: 22 + ((i * 7) % 20),
  drift: i % 2 ? 1 : -1,
}));

function FallingPiece({ piece, height }: { piece: (typeof PIECES)[number]; height: number }) {
  const y = useSharedValue(-60);
  useEffect(() => {
    y.value = withDelay(
      piece.delay,
      withRepeat(withTiming(height + 60, { duration: 4200 + piece.size * 40, easing: Easing.linear }), -1, false),
    );
  }, [height, piece, y]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: y.value },
      { translateX: Math.sin(y.value / 60) * 14 * piece.drift },
      { rotate: `${(y.value / 8) * piece.drift}deg` },
    ],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: `${piece.x}%` }, style]}>
      {piece.kind === 'butterfly' ? (
        <Butterfly size={piece.size + 10} />
      ) : piece.kind === 'heart' ? (
        <Heart size={piece.size} />
      ) : (
        <Flower size={piece.size} petal={colors.peach} />
      )}
    </Animated.View>
  );
}

/** Full-screen celebration when a child completes her heart jar. */
export function Celebration({ visible, name, total, onClose }: { visible: boolean; name: string; total: number; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const beat = useSharedValue(1);
  useEffect(() => {
    if (!visible) return;
    beat.value = withRepeat(withSequence(withSpring(1.15, { damping: 5 }), withTiming(1, { duration: 500 })), -1, false);
  }, [visible, beat]);
  const beatStyle = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {PIECES.map((p, i) => (
          <FallingPiece key={i} piece={p} height={height} />
        ))}
        <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.card}>
          <Animated.View style={beatStyle}>
            <Heart size={120} />
          </Animated.View>
          <Txt weight="bold" size={30} style={{ textAlign: 'center' }}>{t('celebrateTitle', { name })}</Txt>
          <Txt size={20} color={colors.textSoft} style={{ textAlign: 'center' }}>{t('celebrateBody', { total })}</Txt>
          <Button label={t('celebrateButton')} onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(255,240,246,0.92)', alignItems: 'center', justifyContent: 'center', padding: 24, overflow: 'hidden' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 28, gap: 12, alignItems: 'center', maxWidth: 460, width: '100%', ...shadow },
});
