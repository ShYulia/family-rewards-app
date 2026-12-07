import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { dayChoreValues, dayValue, doneKey, isTaskDue, isTaskWeekday } from '@shared/week';
import { t } from '@/i18n';
import type { Task } from '@/lib/data';
import { formatIls } from '@/lib/money';
import { colors, radius } from '@/theme';
import { Flower } from './Art';
import { Txt } from './Ui';

function Check({ done, size }: { done: boolean; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill={done ? colors.success : colors.card} stroke={done ? colors.success : colors.line} strokeWidth={2} />
      {done ? <Path d="M7 12.5l3.2 3.2L17 9" stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  );
}

/** The check mark bounces when a task becomes done. */
function AnimatedCheck({ done, size }: { done: boolean; size: number }) {
  const scale = useSharedValue(1);
  const previous = useRef(done);
  useEffect(() => {
    if (done && !previous.current) {
      scale.value = withSequence(withTiming(0.6, { duration: 0 }), withSpring(1.25, { damping: 6 }), withSpring(1));
    }
    previous.current = done;
  }, [done, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <Check done={done} size={size} />
    </Animated.View>
  );
}

/**
 * What the day has earned so far ("today: 2 ₪ of 4 ₪") with a filling bar. When the amount goes up
 * (a parent just ticked a chore), a small "+2 ₪" floats up so the child sees it right away.
 */
function DayTotal({ earned, max, child, large }: { earned: number; max: number; child: boolean; large: boolean }) {
  const motion = !useReducedMotion();
  const fill = useSharedValue(max > 0 ? earned / max : 0);
  const pop = useSharedValue(0);
  const previous = useRef(earned);
  const [gain, setGain] = useState(0);
  useEffect(() => {
    const ratio = max > 0 ? Math.min(1, earned / max) : 0;
    fill.set(motion ? withTiming(ratio, { duration: 500 }) : ratio);
    if (earned > previous.current && motion) {
      setGain(earned - previous.current);
      pop.set(0);
      pop.set(withSequence(withTiming(1, { duration: 350 }), withDelay(1300, withTiming(2, { duration: 450 }))));
    }
    previous.current = earned;
  }, [earned, max, motion, fill, pop]);
  const barStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const popStyle = useAnimatedStyle(() => ({
    opacity: pop.value <= 1 ? pop.value : 2 - pop.value,
    transform: [{ translateY: -14 * Math.min(pop.value, 1) - 8 * Math.max(0, pop.value - 1) }, { scale: 0.8 + 0.2 * Math.min(pop.value, 1) }],
  }));
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.totalRow}>
        <Txt weight="bold" size={large ? 19 : 15}>
          {t(child ? 'todayEarnedChild' : 'todayEarned', { amount: formatIls(earned), max: formatIls(max) })}
        </Txt>
        {gain > 0 ? (
          <Animated.View pointerEvents="none" style={[styles.pop, popStyle]}>
            <Txt weight="bold" size={large ? 18 : 14} color={colors.success}>{formatIls(gain, true)}</Txt>
          </Animated.View>
        ) : null}
      </View>
      <View style={[styles.bar, large && { height: 12 }]}>
        <Animated.View style={[styles.barFill, barStyle]} />
      </View>
    </View>
  );
}

/**
 * The tasks due on one date, each strictly Done / Not done, with what each chore is worth
 * (that day's 4 ₪ split among its chores) and, optionally, what the day has earned so far.
 * Parents get toggle buttons (unless the week is paid); children only see the status.
 */
export function TaskList({
  tasks,
  date,
  done,
  excused,
  editable,
  locked = false,
  lockNote,
  large = false,
  maxAgorot,
  showTotal = false,
  onToggle,
}: {
  tasks: Task[];
  date: string;
  done: ReadonlySet<string>;
  excused: boolean;
  editable: boolean;
  locked?: boolean;
  /** shown under the list when locked (e.g. the week was already paid) */
  lockNote?: string;
  large?: boolean;
  /** weekly maximum; when given, each chore shows its value */
  maxAgorot?: number;
  /** show "earned today X of 4 ₪" under the list */
  showTotal?: boolean;
  onToggle?: (task: Task, nextDone: boolean) => void;
}) {
  const due = tasks.filter((task) => isTaskDue(task, date));
  const shares = maxAgorot != null ? dayChoreValues(due, date, maxAgorot) : null;
  const value = maxAgorot != null ? dayValue(maxAgorot) : 0;
  const earned = excused ? value : due.reduce((sum, task) => sum + (done.has(doneKey(date, task.id)) ? (shares?.[task.id] ?? 0) : 0), 0);
  const isWeekend = !isTaskWeekday(date); // Friday and Saturday are days off

  if (due.length === 0) {
    return (
      <View style={styles.empty}>
        <Flower size={large ? 30 : 24} petal={colors.mint} />
        <Txt size={large ? 18 : 15} color={colors.textSoft}>{isWeekend ? t('noTasksWeekend') : t('noTasksDay')}</Txt>
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      {excused ? <Txt weight="medium" color={colors.textSoft}>{t('dayExcused')}</Txt> : null}
      {due.map((task) => {
        const isDone = done.has(doneKey(date, task.id));
        const canToggle = editable && !locked;
        return (
          <Pressable
            key={task.id}
            disabled={!canToggle}
            onPress={() => onToggle?.(task, !isDone)}
            accessibilityRole={canToggle ? 'checkbox' : undefined}
            accessibilityState={{ checked: isDone, disabled: !canToggle }}
            style={({ pressed }) => [
              styles.row,
              large && styles.rowLarge,
              isDone && styles.rowDone,
              excused && styles.rowExcused,
              pressed && { opacity: 0.8 },
            ]}
          >
            <AnimatedCheck done={isDone} size={large ? 34 : 28} />
            <View style={{ flex: 1 }}>
              <Txt weight="medium" size={large ? 19 : 16}>{task.title}</Txt>
              {task.time || task.reminderTime ? (
                <Txt size={large ? 15 : 13} color={colors.textSoft}>
                  {[task.time, task.reminderTime ? t('reminderAt', { time: task.reminderTime }) : null].filter(Boolean).join(' · ')}
                </Txt>
              ) : null}
            </View>
            {shares && !excused ? (
              <View style={[styles.value, isDone && styles.valueDone]} accessibilityLabel={t('choreWorth', { amount: formatIls(shares[task.id]) })}>
                <Txt weight="bold" size={large ? 16 : 13} color={isDone ? colors.success : colors.textSoft}>
                  {isDone ? formatIls(shares[task.id], true) : formatIls(shares[task.id])}
                </Txt>
              </View>
            ) : null}
            <Txt weight="bold" size={large ? 16 : 14} color={isDone ? colors.success : colors.textSoft}>
              {editable ? (isDone ? t('taskDone') : t('taskNotDone')) : isDone ? t('taskDoneChild') : t('taskWaitingChild')}
            </Txt>
          </Pressable>
        );
      })}
      {showTotal && maxAgorot != null ? <DayTotal earned={earned} max={value} child={!editable} large={large} /> : null}
      {editable && locked && lockNote ? <Txt size={13} color={colors.textSoft}>{lockNote}</Txt> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  rowLarge: { padding: 16 },
  rowDone: { backgroundColor: '#EAF7F0' },
  rowExcused: { opacity: 0.55 },
  value: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: '#FFF4D6' },
  valueDone: { backgroundColor: '#D9F2E6' },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  pop: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: '#D9F2E6' },
  bar: { height: 8, borderRadius: radius.pill, backgroundColor: '#F1ECEF', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.success },
});
