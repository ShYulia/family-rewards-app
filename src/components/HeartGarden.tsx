import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';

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
  barTrack: { height: 12, borderRadius: 6, backgroundColor: colors.heartSoft, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6, backgroundColor: colors.heart },
});
