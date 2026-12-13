import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { oneTimeForDay, sundayOf } from '@shared/week';
import { t } from '@/i18n';
import {
  removeOneTimeTask,
  setOneTimeTaskDone,
  setTaskDone,
  updateOneTimeTask,
  useDoneRange,
  useExcusedRange,
  useOneTimeTasks,
  useSummary,
  useTasks,
  useWarningWeek,
  useWeekEarnings,
  type Child,
  type EventKind,
  type OneTimeTask,
} from '@/lib/data';
import { israelDate } from '@/lib/dates';
import { gardenKindFor } from '@/lib/garden';
import { formatIls } from '@/lib/money';
import { colors, kidIdentity } from '@/theme';
import { Heart } from './Art';
import { Icon, KidFlower } from './KidBadge';
import { OneTimeTaskForm } from './OneTimeTasks';
import { TaskList } from './TaskList';
import { NewTaskSheet } from './TaskManager';
import { Txt } from './Ui';

/** Ignore a second tap on the same button within this window (accidental double tap). */
const DOUBLE_TAP_MS = 1200;

/**
 * One girl on the parent home screen: her flower and name in her garden's colour, one summary line
 * (hearts · savings, reminders only when there are any), today's tasks, and one quiet action row
 * (task, heart, reminder). The week, money and history are one tap away on her details screen.
 */
export function ChildCard({
  familyId,
  child,
  threshold,
  uid,
  onRecord,
}: {
  familyId: string;
  child: Child;
  threshold: number;
  uid: string;
  onRecord: (kind: EventKind, child: Child) => void;
}) {
  const kind = gardenKindFor(child.id, child.order);
  const identity = kidIdentity[kind];
  const today = israelDate();
  const { data: summary } = useSummary(familyId, child.id);
  const earnings = useWeekEarnings(familyId, child.id, summary.paidThrough);
  const warnings = useWarningWeek(familyId, child.id, sundayOf(today)).data;
  const tasks = useTasks(familyId, child.id).data;
  const doneToday = useDoneRange(familyId, child.id, today, today).data;
  const excusedToday = useExcusedRange(familyId, child.id, today, today).data;
  // One-time tasks for today, including open ones carried forward from earlier days (D94).
  const oneTimeToday = oneTimeForDay(useOneTimeTasks(familyId, child.id).data, today, today);
  const [adding, setAdding] = useState(false);
  const [editingOnce, setEditingOnce] = useState<OneTimeTask | null>(null);
  const lastTap = useRef<Record<EventKind, number>>({ heart: 0, sad: 0 });
  const [bursts, setBursts] = useState(0);

  function tap(kind: EventKind) {
    const now = Date.now();
    if (now - lastTap.current[kind] < DOUBLE_TAP_MS) return;
    lastTap.current[kind] = now;
    if (kind === 'heart') setBursts((n) => n + 1);
    onRecord(kind, child);
  }

  const reminders = warnings.count;
  // "2/20" kept together left-to-right inside the Hebrew line.
  const hearts = `⁦${summary.heartProgress}/${threshold}⁩`;

  return (
    <View style={styles.section}>
      <Pressable
        onPress={() => router.push({ pathname: '/parent/child/[childId]', params: { childId: child.id } })}
        accessibilityRole="button"
        accessibilityLabel={t('kidOpenDetails', { name: child.name })}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.7 }]}
      >
        <KidFlower kind={kind} size={34} />
        <Txt weight="medium" size={24} color={identity.name} style={styles.name} numberOfLines={1}>{child.name}</Txt>
        <Icon name="chevronEnd" size={20} color={colors.textSoft} />
      </Pressable>

      <View
        style={styles.stats}
        accessible
        accessibilityLabel={[
          t('heartsShortA11y', { count: summary.heartProgress, total: threshold }),
          t('balanceShortA11y', { amount: formatIls(summary.moneyAgorot) }),
          reminders > 0 ? (reminders === 1 ? t('remindersWeekOne') : t('remindersWeekMany', { count: reminders })) : null,
        ]
          .filter(Boolean)
          .join(', ')}
      >
        <Heart size={15} color={identity.heart} shine={false} />
        <Txt size={16} weight="medium">{hearts}</Txt>
        <Txt size={16} color={colors.textSoft}>·</Txt>
        <Txt size={16} weight="medium">{formatIls(summary.moneyAgorot)}</Txt>
        {reminders > 0 ? (
          <>
            <Txt size={16} color={colors.textSoft}>·</Txt>
            <Txt size={15} color={colors.link}>{reminders === 1 ? t('remindersWeekOne') : t('remindersWeekMany', { count: reminders })}</Txt>
          </>
        ) : null}
      </View>

      <View style={styles.tasks}>
        <TaskList
          tasks={tasks}
          date={today}
          done={doneToday}
          excused={excusedToday.has(today)}
          editable
          locked={today <= summary.paidThrough}
          lockNote={t('weekLocked')}
          maxAgorot={earnings.maxAgorot}
          onToggle={(task, next) => setTaskDone(familyId, child.id, today, task.id, next, uid)}
          oneTime={oneTimeToday}
          onToggleOneTime={(task, next) => setOneTimeTaskDone(familyId, task.id, uid, next, today)}
          onEditOneTime={setEditingOnce}
        />
      </View>

      <View style={styles.actions}>
        <Action label={t('actionTask')} a11y={t('actionTaskA11y', { name: child.name })} tint={colors.neutralSoft} onPress={() => setAdding(true)}>
          <Icon name="plus" size={16} color={colors.text} />
        </Action>
        <Action label={t('giveHeart')} a11y={t('actionHeartA11y', { name: child.name })} tint={identity.heartSoft} onPress={() => tap('heart')}>
          <Icon name="heart" size={16} color={identity.heart} />
          {Array.from({ length: Math.min(bursts, 3) }, (_, i) => (
            <FloatUpHeart key={bursts - i} color={identity.heart} />
          ))}
        </Action>
        <Action label={t('recordSad')} a11y={t('actionReminderA11y', { name: child.name })} tint={colors.linkSoft} onPress={() => tap('sad')}>
          <Icon name="reminder" size={17} color={colors.link} />
        </Action>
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
    </View>
  );
}

/** One of the three equal actions: a small soft circle with the icon, and its word. 48 points tall. */
function Action({ label, a11y, tint, onPress, children }: { label: string; a11y: string; tint: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
      <View style={[styles.actionIcon, { backgroundColor: tint }]}>{children}</View>
      <Txt weight="medium" size={15}>{label}</Txt>
    </Pressable>
  );
}

/** A small heart that rises and fades out of the heart action after a tap. */
function FloatUpHeart({ color }: { color: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -60 * progress.value }, { scale: 0.8 + 0.6 * progress.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, style]}>
      <Heart size={24} color={color} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: {},
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  name: { flex: 1, lineHeight: 32 },
  stats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  tasks: { paddingTop: 8 },
  actions: { flexDirection: 'row', marginTop: 6 },
  action: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', top: 4 },
});
