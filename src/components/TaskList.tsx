import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { doneKey, isTaskDue, isTaskWeekday } from '@shared/week';
import { t } from '@/i18n';
import type { Task } from '@/lib/data';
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
 * The tasks due on one date, each strictly Done / Not done.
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
  onToggle?: (task: Task, nextDone: boolean) => void;
}) {
  const due = tasks.filter((task) => isTaskDue(task, date));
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
            <Txt weight="bold" size={large ? 16 : 14} color={isDone ? colors.success : colors.textSoft}>
              {editable ? (isDone ? t('taskDone') : t('taskNotDone')) : isDone ? t('taskDoneChild') : t('taskWaitingChild')}
            </Txt>
          </Pressable>
        );
      })}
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
});
