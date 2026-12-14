import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { dayChoreValues, dayValue, doneKey, isCarriedForward, isTaskDue, isTaskWeekday } from '@shared/week';
import { t } from '@/i18n';
import type { OneTimeTask, Task } from '@/lib/data';
import { shortDate } from '@/lib/dates';
import { formatIls } from '@/lib/money';
import { cardTask, colors } from '@/theme';
import { Flower } from './Art';
import { Icon } from './KidBadge';
import { Txt } from './Ui';

/** Colours of the surface the list sits on: parent screens (default) or a child's garden theme. */
export interface TaskTone {
  text: string;
  soft: string;
  ring: string;
  track: string;
}

const PARENT_TONE: TaskTone = { text: colors.text, soft: colors.textSoft, ring: colors.ring, track: colors.divider };

function Check({ done, size, ring }: { done: boolean; size: number; ring: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={10.6} fill={done ? colors.done : 'transparent'} stroke={done ? colors.done : ring} strokeWidth={done ? 1.6 : 1.9} />
      {done ? <Path d="M7 12.5l3.2 3.2L17 9" stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  );
}

/** The check mark bounces when a task becomes done. */
function AnimatedCheck({ done, size, ring }: { done: boolean; size: number; ring: string }) {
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
      <Check done={done} size={size} ring={ring} />
    </Animated.View>
  );
}

/**
 * What the day has earned so far ("היום: 2 ₪ מתוך 4 ₪"). Children also get a filling bar and a small
 * "+2 ₪" that floats up when a parent ticks a chore; parents see the line alone.
 */
function DayTotal({ earned, max, child, large, tone }: { earned: number; max: number; child: boolean; large: boolean; tone: TaskTone }) {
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
        <Txt size={large ? 18 : 14} color={child ? tone.text : tone.soft}>
          {t(child ? 'todayEarnedChild' : 'dayLine', { amount: formatIls(earned), max: formatIls(max) })}
        </Txt>
        {gain > 0 && child ? (
          <Animated.View pointerEvents="none" style={[styles.pop, popStyle]}>
            <Txt weight="bold" size={large ? 18 : 14} color={colors.done}>{formatIls(gain, true)}</Txt>
          </Animated.View>
        ) : null}
      </View>
      {child ? (
        <View style={[styles.bar, { backgroundColor: tone.track }, large && { height: 10 }]}>
          <Animated.View style={[styles.barFill, barStyle]} />
        </View>
      ) : null}
    </View>
  );
}

/** "19:30" once when the reminder is at the task's time; otherwise "time · 🔔 reminder". */
function Meta({ parts, large, color }: { parts: (string | { bell: string } | null | undefined | false)[]; large: boolean; color: string }) {
  const items = parts.filter(Boolean) as (string | { bell: string })[];
  if (items.length === 0) return null;
  const size = large ? 16 : 13;
  return (
    <View style={styles.meta}>
      {items.map((p, i) => (
        <View key={i} style={styles.metaItem}>
          {i > 0 ? <Txt size={size} color={color}>·</Txt> : null}
          {typeof p === 'string' ? (
            <Txt size={size} color={color}>{p}</Txt>
          ) : (
            <>
              <Icon name="bell" size={size} color={color} />
              <Txt size={size} color={color}>{p.bell}</Txt>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

function choreMeta(task: Task, child: boolean): (string | { bell: string } | null)[] {
  const sameTime = !!task.time && !!task.reminderTime && task.time.trim() === task.reminderTime;
  if (child) return [sameTime ? null : task.time, task.reminderTime ? t('reminderAtChild', { time: task.reminderTime }) : null];
  if (sameTime) return [{ bell: task.reminderTime! }];
  return [task.time, task.reminderTime ? { bell: task.reminderTime } : null];
}

/**
 * The tasks due on one date. Parents tick a task only on its circle (never on the rest of the row);
 * the circle is small but has a 44-point touch area. Chores show what they are worth (that day's
 * 4 ₪ split among its chores); one-time tasks (D94) are labelled "חד-פעמית", have no value, and a
 * visible ⋮ for edit / remove. Children see the same list read-only, larger and warmer.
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
  oneTime = [],
  oneTimeLocked = false,
  onToggleOneTime,
  onEditOneTime,
  tone = PARENT_TONE,
  rowTint,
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
  /** the one-time tasks shown on this date (see oneTimeForDay) */
  oneTime?: OneTimeTask[];
  /** e.g. a future day: one-time tasks can't be ticked yet (paid weeks don't lock them) */
  oneTimeLocked?: boolean;
  onToggleOneTime?: (task: OneTimeTask, nextDone: boolean) => void;
  onEditOneTime?: (task: OneTimeTask) => void;
  tone?: TaskTone;
  /** the warm parent card (D98): each row on this soft colour (mint when done), its value in a chip */
  rowTint?: string;
}) {
  const due = tasks.filter((task) => isTaskDue(task, date));
  const shares = maxAgorot != null ? dayChoreValues(due, date, maxAgorot) : null;
  const value = maxAgorot != null ? dayValue(maxAgorot) : 0;
  const earned = excused ? value : due.reduce((sum, task) => sum + (done.has(doneKey(date, task.id)) ? (shares?.[task.id] ?? 0) : 0), 0);
  const isWeekend = !isTaskWeekday(date); // Friday and Saturday are days off
  const child = !editable;
  const check = large ? 34 : 22;
  const slop = Math.max(0, (44 - check) / 2) + 2;
  const titleSize = large ? 21 : 16;

  if (due.length === 0 && oneTime.length === 0) {
    return (
      <View style={styles.empty}>
        <Flower size={large ? 30 : 22} petal={colors.mint} />
        <Txt size={large ? 18 : 15} color={tone.soft}>{isWeekend ? t('noTasksWeekend') : t('noTasksDay')}</Txt>
      </View>
    );
  }

  return (
    <View>
      {excused && due.length > 0 ? <Txt weight="medium" color={tone.soft} style={{ marginBottom: 4 }}>{t('dayExcused')}</Txt> : null}
      {due.map((task) => {
        const isDone = done.has(doneKey(date, task.id));
        const canToggle = editable && !locked;
        const share = shares?.[task.id];
        return (
          <View key={task.id} style={[styles.row, large && styles.rowLarge, excused && styles.rowExcused, rowTint ? [styles.tinted, { backgroundColor: isDone ? cardTask.doneSoft : rowTint }] : null]}>
            {editable ? (
              <Pressable
                disabled={!canToggle}
                onPress={() => onToggle?.(task, !isDone)}
                hitSlop={slop}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isDone, disabled: !canToggle }}
                accessibilityLabel={task.title}
                accessibilityValue={share != null && !excused ? { text: formatIls(share) } : undefined}
                style={({ pressed }) => [styles.check, pressed && { opacity: 0.6 }]}
              >
                <AnimatedCheck done={isDone} size={check} ring={tone.ring} />
              </Pressable>
            ) : (
              <View style={styles.check} accessible accessibilityLabel={isDone ? t('taskDoneChild') : t('taskWaitingChild')}>
                <AnimatedCheck done={isDone} size={check} ring={tone.ring} />
              </View>
            )}
            <View style={styles.body}>
              <Txt size={titleSize} color={isDone && !child ? tone.soft : tone.text}>{task.title}</Txt>
              {child && isDone ? (
                <Txt size={16} weight="medium" color={colors.done}>{t('taskDoneChild')}</Txt>
              ) : (
                <Meta parts={choreMeta(task, child)} large={large} color={tone.soft} />
              )}
            </View>
            {share != null && !excused && rowTint ? (
              <View style={[styles.valueChip, { backgroundColor: isDone ? cardTask.valueDoneSoft : cardTask.valueSoft }]} accessible accessibilityLabel={t('choreWorth', { amount: formatIls(share) })}>
                <Txt size={13} weight="bold" color={isDone ? colors.done : colors.text}>{formatIls(share)}</Txt>
              </View>
            ) : share != null && !excused ? (
              <Txt
                size={large ? 19 : 14}
                weight={isDone ? 'medium' : 'regular'}
                color={isDone ? colors.done : tone.soft}
                style={[styles.value, large && { lineHeight: 28 }]}
                accessibilityLabel={t('choreWorth', { amount: formatIls(share) })}
              >
                {isDone ? formatIls(share, true) : formatIls(share)}
              </Txt>
            ) : null}
          </View>
        );
      })}
      {showTotal && maxAgorot != null && due.length > 0 ? (
        <View style={{ marginTop: large ? 10 : 6 }}>
          <DayTotal earned={earned} max={value} child={child} large={large} tone={tone} />
        </View>
      ) : null}
      {oneTime.map((task) => {
        const canToggle = editable && !oneTimeLocked;
        const carried = isCarriedForward(task, date);
        return (
          <View key={task.id} style={[styles.row, large && styles.rowLarge, rowTint ? [styles.tinted, { backgroundColor: task.done ? cardTask.doneSoft : rowTint }] : null]}>
            {editable ? (
              <Pressable
                disabled={!canToggle}
                onPress={() => onToggleOneTime?.(task, !task.done)}
                hitSlop={slop}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: task.done, disabled: !canToggle }}
                accessibilityLabel={task.title}
                style={({ pressed }) => [styles.check, pressed && { opacity: 0.6 }]}
              >
                <AnimatedCheck done={task.done} size={check} ring={tone.ring} />
              </Pressable>
            ) : (
              <View style={styles.check} accessible accessibilityLabel={task.done ? t('taskDoneChild') : t('taskWaitingChild')}>
                <AnimatedCheck done={task.done} size={check} ring={tone.ring} />
              </View>
            )}
            <View style={styles.body}>
              <Txt size={titleSize} color={task.done && !child ? tone.soft : tone.text}>{task.title}</Txt>
              {child ? (
                task.done ? (
                  <Txt size={16} weight="medium" color={colors.done}>{t('taskDoneChild')}</Txt>
                ) : (
                  <Meta parts={[t('oneTimeChild'), task.reminderTime ? t('reminderAtChild', { time: task.reminderTime }) : null]} large={large} color={tone.soft} />
                )
              ) : (
                <View style={styles.meta}>
                  {rowTint ? null : <Txt size={13} color={tone.soft}>{t('oneTimeBadge')}</Txt>}
                  {carried ? (
                    <Txt size={13} weight="medium" color={tone.text}>{rowTint ? '' : '· '}{t('carriedFrom', { date: shortDate(task.date) })}</Txt>
                  ) : null}
                  {task.reminderTime ? <Meta parts={[{ bell: task.reminderTime }]} large={false} color={tone.soft} /> : null}
                </View>
              )}
            </View>
            {rowTint && !child ? (
              <View style={styles.onceChip}>
                <Txt size={12} color={tone.soft}>{t('oneTimeBadge')}</Txt>
              </View>
            ) : null}
            {editable && onEditOneTime ? (
              <Pressable
                onPress={() => onEditOneTime(task)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('oneTimeOptions', { title: task.title })}
                style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}
              >
                <Icon name="more" size={20} color={tone.soft} />
              </Pressable>
            ) : null}
          </View>
        );
      })}
      {editable && locked && lockNote ? <Txt size={13} color={tone.soft} style={{ marginTop: 4 }}>{lockNote}</Txt> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 7 },
  rowLarge: { gap: 16, paddingVertical: 12 },
  rowExcused: { opacity: 0.55 },
  check: { marginTop: 1 },
  body: { flex: 1, minWidth: 0, gap: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  value: { lineHeight: 24 },
  more: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  tinted: { alignItems: 'center', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 7 },
  valueChip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  onceChip: { borderWidth: 1, borderColor: cardTask.chipLine, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pop: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#D9F2E6' },
  bar: { height: 8, borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999, backgroundColor: colors.done },
});
