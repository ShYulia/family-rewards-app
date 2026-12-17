import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow } from '@/theme';
import { FloatingDecor } from './Decor';

type Weight = 'regular' | 'medium' | 'bold';

export function Txt({
  weight = 'regular',
  size = 16,
  color = colors.text,
  style,
  ...rest
}: TextProps & { weight?: Weight; size?: number; color?: string }) {
  return <Text {...rest} style={[{ fontFamily: fonts[weight], fontSize: size, color, lineHeight: Math.round(size * 1.35) }, style]} />;
}

/**
 * The bottom padding a screen's content needs: its own designed spacing (from `contentStyle`, or the
 * default) plus the Android navigation bar. Only the content is padded, so the screen's background
 * still runs behind the bar, while the last item can always scroll fully above it — on three-button
 * and gesture navigation alike, with the real height of the bar on each device.
 */
export function contentBottomPadding(style: StyleProp<ViewStyle>, bottomInset: number): number {
  const flat = StyleSheet.flatten(style) ?? {};
  const own = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding ?? 0;
  return (typeof own === 'number' ? own : 0) + bottomInset;
}

/**
 * Every screen of the app. The app is edge-to-edge (Expo SDK 58): it draws behind the status bar and
 * the navigation bar, so this keeps the top and sides clear of the system bars (and camera cutouts)
 * and gives the content extra bottom room equal to the navigation bar (`contentBottomPadding`).
 * A screen that doesn't scroll gets that room on its container, so everything inside it — including
 * buttons positioned at its bottom — stays above the bar.
 */
export function Screen({
  children,
  scroll = true,
  decor = true,
  background,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  decor?: boolean;
  background?: string;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const paddingBottom = contentBottomPadding([styles.content, contentStyle], insets.bottom);
  return (
    <SafeAreaView style={[styles.screen, background ? { backgroundColor: background } : null]} edges={['top', 'left', 'right']}>
      {decor ? <FloatingDecor /> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, contentStyle, { paddingBottom }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }, contentStyle, { paddingBottom }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  color = colors.heart,
  textColor = '#FFFFFF',
  disabled,
  loading,
  style,
  textStyle,
  ...rest
}: Omit<PressableProps, 'style'> & {
  label: string;
  color?: string;
  textColor?: string;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: color, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={textColor} /> : <Txt weight="bold" size={17} color={textColor} style={textStyle}>{label}</Txt>}
    </Pressable>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.heart} />
    </View>
  );
}

export function Message({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.center}>
      <Card style={{ maxWidth: 420, alignItems: 'center', gap: 12 }}>
        <Txt weight="bold" size={22} style={{ textAlign: 'center' }}>{title}</Txt>
        {body ? <Txt color={colors.textSoft} style={{ textAlign: 'center' }}>{body}</Txt> : null}
        {children}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, ...shadow },
  button: {
    minHeight: 52,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
});
