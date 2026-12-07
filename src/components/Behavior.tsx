import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { SAD_THRESHOLD, sundayOf, warningMarks } from '@shared/week';
import { t } from '@/i18n';
import { useChildConsequences, useWarningWeek } from '@/lib/data';
import { dayLabel } from '@/lib/format';
import { colors, radius } from '@/theme';
import { WarningMark } from './Art';
import { Card, Txt } from './Ui';

/** One of the three marks. When it fills, it settles in with a small, calm pop. */
function Mark({ filled, size }: { filled: boolean; size: number }) {
  const reduceMotion = useReducedMotion();
  const was = useRef(filled);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (filled && !was.current && !reduceMotion) {
      scale.set(0.4);
      scale.set(withSequence(withTiming(1.15, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 220 })));
    }
    was.current = filled;
  }, [filled, reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <WarningMark size={size} filled={filled} />
    </Animated.View>
  );
}

/** Three warning marks, `filled` of them filled (right to left in Hebrew). */
export function WarningMarks({ filled, size = 22 }: { filled: number; size?: number }) {
  return (
    <View style={[styles.marks, { gap: size * 0.35 }]} accessible={false}>
      {Array.from({ length: SAD_THRESHOLD }, (_, i) => (
        <Mark key={i} filled={i < filled} size={size} />
      ))}
    </View>
  );
}

/**
 * The child's "this week's behaviour" section (D83): three marks, "1 מתוך 3 אזהרות", the rule,
 * and any tablet-free day still to come (also from an earlier week). Read-only and calm: no
 * reasons, no sad faces, and nothing to do with hearts, the garden or money.
 */
export function BehaviorPanel({
  familyId,
  childId,
  today,
  large = false,
  textColor = colors.text,
  softColor = colors.textSoft,
  shadowColor,
}: {
  familyId: string;
  childId: string;
  today: string;
  large?: boolean;
  textColor?: string;
  softColor?: string;
  shadowColor?: string;
}) {
  const week = useWarningWeek(familyId, childId, sundayOf(today));
  const open = useChildConsequences(familyId, childId, true);
  const { count, consequencesActive } = week.data;
  const filled = warningMarks(count, consequencesActive);
  const status = count === 0 ? t('warningsNone') : t('warningsOf', { count: filled, total: SAD_THRESHOLD });

  return (
    <View accessible accessibilityLabel={[t('behaviorTitle'), status, t('warningsRule')].join('. ')}>
    <Card style={[styles.card, shadowColor ? { shadowColor } : null]}>
      <Txt weight="bold" size={large ? 24 : 21} color={textColor}>{t('behaviorTitle')}</Txt>
      {week.loading ? (
        <View style={{ height: large ? 52 : 44 }} />
      ) : (
        <View style={styles.row}>
          <WarningMarks filled={filled} size={large ? 46 : 40} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="bold" size={large ? 22 : 19} color={textColor}>{status}</Txt>
            {count > SAD_THRESHOLD ? <Txt size={15} color={softColor}>{t('warningsWeekTotal', { count })}</Txt> : null}
          </View>
        </View>
      )}
      <Txt size={large ? 17 : 16} color={softColor}>{t('warningsRule')}</Txt>
      {open.data.map((c) => (
        <View key={c.id} style={styles.day}>
          <WarningMark size={22} />
          <Txt weight="medium" size={large ? 17 : 16} color={textColor} style={{ flex: 1 }}>
            {c.status === 'scheduled' && c.scheduledDate ? t('tabletFreeDay', { day: dayLabel(c.scheduledDate) }) : t('tabletFreeDayPending')}
          </Txt>
        </View>
      ))}
      <Txt size={14} color={softColor}>{t('warningsReset')}</Txt>
    </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  marks: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.sadSoft,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
});
