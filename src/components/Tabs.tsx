import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, shadow } from '@/theme';
import { Txt } from './Ui';

/** Simple segmented tabs (large on tablets for small fingers). */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  large = false,
  accent = colors.heartSoft,
  textColor = colors.text,
}: {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  large?: boolean;
  accent?: string;
  textColor?: string;
}) {
  return (
    <View style={styles.bar}>
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(tab.key)}
            style={[styles.tab, large && styles.large, active && { backgroundColor: accent }]}
          >
            <Txt weight={active ? 'bold' : 'medium'} size={large ? 19 : 16} color={textColor}>{tab.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 6, backgroundColor: colors.card, borderRadius: radius.pill, padding: 6, ...shadow },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radius.pill },
  large: { paddingVertical: 14 },
});
