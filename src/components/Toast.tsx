import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '@/theme';
import { Txt } from './Ui';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

/** Bottom snackbar with up to two actions (e.g. "Add note" and "Undo"). Hides itself. */
export function Toast({
  message,
  actions,
  onHide,
  durationMs = 9000,
}: {
  message: string;
  actions: ToastAction[];
  onHide: () => void;
  durationMs?: number;
}) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
  }, [message, durationMs, onHide]);

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(16)}
      exiting={FadeOutDown}
      style={[styles.toast, { bottom: 16 + insets.bottom }]}
    >
      <Txt weight="medium" color="#FFFFFF" style={{ flex: 1 }}>{message}</Txt>
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable key={a.label} onPress={a.onPress} hitSlop={12} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
            <Txt weight="bold" color={colors.butter}>{a.label}</Txt>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    minHeight: 56,
    borderRadius: radius.md,
    backgroundColor: colors.text,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    ...shadow,
  },
  actions: { flexDirection: 'row', gap: 4 },
  action: { paddingHorizontal: 10, paddingVertical: 8 },
});
