import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { isTaskWeekday, oneTimeForDay, reminderMarks, sundayOf } from '@shared/week';
import { t } from '@/i18n';
import {
  removeOneTimeTask,
  setOneTimeTaskDone,
  setTaskDone,
  updateOneTimeTask,
  useDoneRange,
  useEvents,
  useExcusedRange,
  useOneTimeTasks,
  useSummary,
  useTasks,
  useWarningWeek,
  useWeekEarnings,
  type Child,
  type EventKind,
  type Member,
  type OneTimeTask,
} from '@/lib/data';
import { israelDate } from '@/lib/dates';
import { relativeTime } from '@/lib/format';
import { formatIls } from '@/lib/money';
import { accentFor, colors, radius } from '@/theme';
import { Coin, Flower, Heart, WarningMark } from './Art';
import { WarningMarks } from './Behavior';
import { HeartBar } from './HeartGarden';
import { OneTimeTaskForm } from './OneTimeTasks';
import { TaskList } from './TaskList';
import { NewTaskSheet } from './TaskManager';
import { WeekEarnings } from './WeekEarnings';
import { Card, Txt } from './Ui';

/** Ignore a second tap on the same button within this window (accidental double tap). */
const DOUBLE_TAP_MS = 1200;

export function ChildCard({
  familyId,
  child,
  threshold,
  members,
  uid,
  onRecord,
}: {
  familyId: string;
  child: Child;
  threshold: number;
  members: Record<string, Member>;
  uid: string;
  onRecord: (kind: EventKind, child: Child) => void;
}) {
  const accent = accentFor(child.order);
  const today = israelDate();
  const { data: summary } = useSummary(familyId, child.id);
  const earnings = useWeekEarnings(familyId, child.id, summary.paidThrough);
  const { data: recent } = useEvents(familyId, child.id, 'heart', 5);
  const { data: recentSad } = useEvents(familyId, child.id, 'sad', 5);
  const warnings = useWarningWeek(familyId, child.id, sundayOf(today)).data;
  const tasks = useTasks(familyId, child.id).data;
  const doneToday = useDoneRange(familyId, child.id, today, today).data;
  const excusedToday = useExcusedRange(familyId, child.id, today, today).data;
  // One-time tasks for today, including open ones carried forward from earlier days (D94).
  const oneTimeToday = oneTimeForDay(useOneTimeTasks(familyId, child.id).data, today, today);
  const [adding, setAdding] = useState(false);
  const [editingOnce, setEditingOnce] = useState<OneTimeTask | null>(null);
  const last = recent.find((e) => !e.removed);
  const lastSad = recentSad.find((e) => !e.removed);
  const lastTap = useRef<Record<EventKind, number>>({ heart: 0, sad: 0 });
  const [bursts, setBursts] = useState(0);

  function tap(kind: EventKind) {
    const now = Date.now();
    if (now - lastTap.current[kind] < DOUBLE_TAP_MS) return;
    lastTap.current[kind] = now;
    if (kind === 'heart') setBursts((n) => n + 1);
    onRecord(kind, child);
  }

  return (
    <Card style={[styles.card, { borderColor: accent.main }]}>
      <Pressable onPress={() => router.push({ pathname: '/parent/child/[childId]', params: { childId: child.id } })} style={styles.header}>
        <Flower size={34} petal={accent.main} />
        <Txt weight="bold" size={24} style={{ flex: 1 }}>{child.name}</Txt>
        <Txt weight="medium" color={accent.deep}>{t('childDetails')}</Txt>
      </Pressable>

      <View style={styles.progressRow}>
        <Heart size={22} />
        <Txt weight="bold" size={18}>{t('heartsProgress', { count: summary.heartProgress, total: threshold })}</Txt>
      </View>
      <HeartBar filled={summary.heartProgress} total={threshold} />
      <Txt size={14} color={colors.textSoft}>
        {last
          ? t('lastHeart', { who: members[last.createdBy]?.displayName ?? '', when: relativeTime(last.createdAt) })
          : t('noHeartsYet')}
      </Txt>

      <View style={styles.infoRow}>
        <View style={styles.info}>
          <Coin size={22} />
          <Txt color={colors.textSoft}>{t('balance')}:</Txt>
          <Txt weight="bold">{formatIls(summary.moneyAgorot)}</Txt>
        </View>
        <View style={styles.info} accessible accessibilityLabel={t('sadThisWeek', { count: warnings.count })}>
          <WarningMarks filled={reminderMarks(warnings)} size={18} />
          <Txt weight="medium" color={colors.sad}>{t('sadThisWeek', { count: warnings.count })}</Txt>
        </View>
      </View>
      <WeekEarnings earnings={earnings} compact />
      {lastSad ? (
        <Txt size={14} color={colors.textSoft}>
          {t('lastSad', { who: members[lastSad.createdBy]?.displayName ?? '', when: relativeTime(lastSad.createdAt) })}
        </Txt>
      ) : null}

      <View style={{ gap: 6 }}>
        <View style={styles.tasksHeader}>
          <Txt weight="bold" color={colors.textSoft} style={{ flex: 1 }}>{t('todayTasks')}</Txt>
          <Pressable
            onPress={() => setAdding(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${t('addTask')} – ${child.name}`}
            style={({ pressed }) => [styles.addTask, { borderColor: accent.main }, pressed && { opacity: 0.7 }]}
          >
            <Txt weight="bold" size={14} color={accent.deep}>{t('addTaskShort')}</Txt>
          </Pressable>
        </View>
        <TaskList
          tasks={tasks}
          date={today}
          done={doneToday}
          excused={excusedToday.has(today)}
          editable
          locked={today <= summary.paidThrough}
          lockNote={t('weekLocked')}
          maxAgorot={earnings.maxAgorot}
          showTotal={isTaskWeekday(today)}
          onToggle={(task, next) => setTaskDone(familyId, child.id, today, task.id, next, uid)}
          oneTime={oneTimeToday}
          onToggleOneTime={(task, next) => setOneTimeTaskDone(familyId, task.id, uid, next, today)}
          onEditOneTime={setEditingOnce}
        />
      </View>

      <NewTaskSheet visible={adding} familyId={familyId} childId={child.id} kids={[child]} uid={uid} onClose={() => setAdding(false)} />
      <Modal visible={editingOnce != null} transparent animationType="slide" onRequestClose={() => setEditingOnce(null)}>
        {editingOnce != null ? (
          <OneTimeTaskForm
            task={editingOnce}
            childId={child.id}
            kids={[child]}
            today={today}
            onClose={() => setEditingOnce(null)}
            onSave={(fields) => {
              if (!editingOnce.done) updateOneTimeTask(familyId, editingOnce.id, uid, fields);
              setEditingOnce(null);
            }}
            onRemove={() => {
              removeOneTimeTask(familyId, editingOnce.id, uid);
              setEditingOnce(null);
            }}
          />
        ) : null}
      </Modal>

      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('giveHeart')} ${child.name}`}
          onPress={() => tap('heart')}
          style={({ pressed }) => [styles.bigButton, styles.heartButton, pressed && styles.pressed]}
        >
          <Heart size={40} color="#FFFFFF" shine={false} />
          <Txt weight="bold" size={18} color="#FFFFFF">{t('giveHeart')}</Txt>
          {Array.from({ length: Math.min(bursts, 3) }, (_, i) => (
            <FloatUpHeart key={bursts - i} />
          ))}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('recordSad')} ${child.name}`}
          onPress={() => tap('sad')}
          style={({ pressed }) => [styles.bigButton, styles.sadButton, pressed && styles.pressed]}
        >
          <WarningMark size={32} />
          <Txt weight="bold" size={16} color={colors.sad}>{t('recordSad')}</Txt>
        </Pressable>
      </View>
    </Card>
  );
}

/** A small heart that rises and fades out of the button after a tap. */
function FloatUpHeart() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -70 * progress.value }, { scale: 0.8 + 0.6 * progress.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, style]}>
      <Heart size={30} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, borderWidth: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 6 },
  tasksHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addTask: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1.5, backgroundColor: colors.card },
  bigButton: {
    height: 84,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  heartButton: { flex: 2, backgroundColor: colors.heart, flexDirection: 'row', gap: 10 },
  sadButton: { flex: 1, backgroundColor: colors.sadSoft },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  burst: { position: 'absolute', top: 6 },
});
