import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { reminderMarks, SAD_THRESHOLD, sundayOf } from '@shared/week';
import { t } from '@/i18n';
import { useChildConsequences, useWarningWeek } from '@/lib/data';
import { dayLabel } from '@/lib/format';
import { colors, radius } from '@/theme';
import { Sprout, WarningMark } from './Art';
import { Card, Txt } from './Ui';

const REPAIR_BG = '#E7F6EE';
const REPAIR_TEXT = '#2F7A57';

/** Scale value that plays a small, calm pop whenever `value` grows (not on first show, not with reduced motion). */
function usePopOnIncrease(value: number) {
  const reduceMotion = useReducedMotion();
  const was = useRef(value);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (value > was.current && !reduceMotion) {
      scale.set(0.4);
      scale.set(withSequence(withTiming(1.15, { duration: 280, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 240 })));
    }
    was.current = value;
  }, [value, reduceMotion, scale]);
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
}

function Mark({ filled, size }: { filled: boolean; size: number }) {
  const style = usePopOnIncrease(filled ? 1 : 0);
  return (
    <Animated.View style={style}>
      <WarningMark size={size} filled={filled} />
    </Animated.View>
  );
}

/** Three reminder marks, `filled` of them filled (right to left in Hebrew). */
export function WarningMarks({ filled, size = 22 }: { filled: number; size?: number }) {
  return (
    <View style={[styles.marks, { gap: size * 0.35 }]} accessible={false}>
      {Array.from({ length: SAD_THRESHOLD }, (_, i) => (
        <Mark key={i} filled={i < filled} size={size} />
      ))}
    </View>
  );
}

/** "הצלחת לתקן!" — shown all week once she has put a reminder right; it pops when a new one arrives. */
function Repaired({ count, large }: { count: number; large: boolean }) {
  const style = usePopOnIncrease(count);
  return (
    <View style={styles.repaired}>
      <Animated.View style={style}>
        <Sprout size={large ? 40 : 34} />
      </Animated.View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold" size={large ? 21 : 19} color={REPAIR_TEXT}>{t('repaired')}</Txt>
        <Txt size={large ? 17 : 16} color={REPAIR_TEXT}>{t('repairedEffort')}</Txt>
        <Txt size={14} color={REPAIR_TEXT}>{t('repairedCount', { count })}</Txt>
      </View>
    </View>
  );
}

/**
 * The child's behaviour section (D83, D85, D86): "תמיד אפשר לתקן 🌱", three reminder marks,
 * praise for reminders she put right, a fresh start after a tablet-free day, the rule, and any
 * tablet-free day still to come (also from an earlier week). Read-only; no reasons, no sad faces,
 * nothing to do with hearts, the garden or money.
 */
export function BehaviorPanel({
  familyId,
  childId,
  today,
  large = false,
  textColor = colors.text,
  softColor = colors.textSoft,
  shadowColor,
  linkColor = colors.link,
}: {
  familyId: string;
  childId: string;
  today: string;
  large?: boolean;
  textColor?: string;
  softColor?: string;
  shadowColor?: string;
  /** the "איך זה עובד?" link: neutral or purple, never red */
  linkColor?: string;
}) {
  const week = useWarningWeek(familyId, childId, sundayOf(today));
  const open = useChildConsequences(familyId, childId, true);
  const w = week.data;
  const filled = reminderMarks(w);
  const status = filled === 0 ? t('warningsNone') : t('warningsOf', { count: filled, total: SAD_THRESHOLD });
  const freshStart = filled === 0 && w.cleared > 0 && open.data.length === 0;
  const [rules, setRules] = useState(false);

  return (
    <Card style={[styles.card, shadowColor ? { shadowColor } : null]}>
      <View accessible accessibilityLabel={[t('behaviorTitle'), t('newChance'), status, w.resolved > 0 ? t('repaired') : ''].filter(Boolean).join('. ')} style={{ gap: 2 }}>
        <Txt weight="bold" size={large ? 22 : 20} color={textColor}>{t('behaviorTitle')}</Txt>
        <Txt size={large ? 17 : 16} color={softColor}>{t('newChance')}</Txt>
      </View>
      {week.loading ? (
        <View style={{ height: 36 }} />
      ) : (
        <View style={styles.row}>
          <WarningMarks filled={filled} size={large ? 30 : 28} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="medium" size={large ? 18 : 17} color={textColor}>{status}</Txt>
            {w.count > SAD_THRESHOLD ? <Txt size={15} color={softColor}>{t('warningsWeekTotal', { count: w.count })}</Txt> : null}
          </View>
        </View>
      )}
      {w.resolved > 0 ? <Repaired count={w.resolved} large={large} /> : null}
      {freshStart ? (
        <View style={styles.fresh}>
          <Sprout size={24} />
          <Txt weight="medium" size={large ? 17 : 16} color={REPAIR_TEXT} style={{ flex: 1 }}>{t('freshStart')}</Txt>
        </View>
      ) : null}
      {open.data.map((c) => (
        <View key={c.id} style={styles.day}>
          <WarningMark size={22} />
          <Txt weight="medium" size={large ? 17 : 16} color={textColor} style={{ flex: 1 }}>
            {c.status === 'scheduled' && c.scheduledDate ? t('tabletFreeDay', { day: dayLabel(c.scheduledDate) }) : t('tabletFreeDayPending')}
          </Txt>
        </View>
      ))}
      <Pressable
        onPress={() => setRules((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: rules }}
        hitSlop={8}
        style={({ pressed }) => [styles.how, pressed && { opacity: 0.6 }]}
      >
        <Txt weight="medium" size={16} color={linkColor}>{t('howItWorks')}</Txt>
      </Pressable>
      {rules ? (
        <View style={{ gap: 4 }}>
          <Txt size={large ? 17 : 16} color={softColor}>{t('warningsRule')}</Txt>
          <Txt size={15} color={softColor}>{t('warningsReset')}</Txt>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  how: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  marks: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  repaired: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: REPAIR_BG,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  fresh: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
