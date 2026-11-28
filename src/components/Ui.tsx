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
import { SafeAreaView } from 'react-native-safe-area-context';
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
  return (
    <SafeAreaView style={[styles.screen, background ? { backgroundColor: background } : null]} edges={['top', 'left', 'right']}>
      {decor ? <FloatingDecor /> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }, contentStyle]}>{children}</View>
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
