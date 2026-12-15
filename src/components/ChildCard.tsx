import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { dayCredit, doneKey, isTaskDue, oneTimeForDay, planForDay, sundayOf } from '@shared/week';
import { t } from '@/i18n';
import {
  removeOneTimeTask,
  setOneTimeTaskDone,
  setTaskDone,
  updateOneTimeTask,
  useDayPlans,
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
import { cardTask, colors, kidIdentity, radius, shadow } from '@/theme';
import { Coin, Heart, WarningMark } from './Art';
import { Icon, KidFlower } from './KidBadge';
import { OneTimeTaskForm } from './OneTimeTasks';
import { TaskList } from './TaskList';
import { NewTaskSheet } from './TaskManager';
import { Txt } from './Ui';

/** Ignore a second tap on the same button within this window (accidental double tap). */
const DOUBLE_TAP_MS = 1200;

/**
 * One girl on the parent home screen (D98): the warm card in her garden's colours — flower and name,
 * hearts as "14/20", reminders only when there are any, balance and this week in one strip, today's
 * tasks on coloured rows, and the big heart and reminder buttons. No progress bars; the week, money
 * and history (last heart, last reminder) are one tap away on her details screen.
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
  // Today's fixed division of the money (D99), when the server has set it.
  const todayPlan = useDayPlans(familyId, child.id, today, today).data.get(today) ?? null;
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
  // "14/20" kept together left-to-right inside the Hebrew line.
  const hearts = `\u2066${summary.heartProgress}/${threshold}\u2069`;
  // What today is worth and what was earned so far, as plain numbers (no bar on the parent card).
  const due = tasks.filter((task) => isTaskDue(task, today));
  const plan = todayPlan ?? planForDay(tasks, today, earnings.maxAgorot);
  const dayMax = plan.value;
  const earnedToday = dayCredit(plan, (id) => doneToday.has(doneKey(today, id)), excusedToday.has(today)).total;
  const openDetails = () => router.push({ pathname: '/parent/child/[childId]', params: { childId: child.id } });

  return (
    <View style={[styles.card, { borderColor: identity.border }]}>
      <View style={styles.head}>
        <KidFlower kind={kind} size={36} />
        <Txt weight="bold" size={25} color={identity.name} style={styles.name} numberOfLines={1}>{child.name}</Txt>
        <Pressable
          onPress={openDetails}
          accessibilityRole="button"
          accessibilityLabel={t('kidOpenDetails', { name: child.name })}
          hitSlop={8}
          style={({ pressed }) => [styles.details, pressed && { opacity: 0.6 }]}
        >
          <Txt weight="medium" size={15} color={identity.name}>{t('noticeDetails')}</Txt>
          <Icon name="chevronEnd" size={16} color={identity.name} />
        </Pressable>
      </View>

      <View style={styles.heartsRow}>
        <View style={styles.hearts} accessible accessibilityLabel={t('heartsShortA11y', { count: summary.heartProgress, total: threshold })}>
          <Heart size={26} color={identity.heart} shine={false} />
          <Txt weight="bold" size={22}>{hearts}</Txt>
        </View>
        {reminders > 0 ? (
          <View style={styles.reminders} accessible accessibilityLabel={reminders === 1 ? t('remindersWeekOne') : t('remindersWeekMany', { count: reminders })}>
            <WarningMark size={18} />
            <Txt weight="medium" size={14} color={cardTask.reminderText}>{reminders === 1 ? t('remindersOne') : t('remindersCount', { count: reminders })}</Txt>
          </View>
        ) : null}
      </View>

      <View style={[styles.money, { backgroundColor: identity.soft }]}>
        <Coin size={22} />
        <Txt size={15} color={colors.textSoft}>{t('cardBalance')}</Txt>
        <Txt weight="bold" size={16}>{formatIls(summary.moneyAgorot)}</Txt>
        <View style={[styles.moneyLine, { backgroundColor: identity.border }]} />
        <Txt size={15} color={colors.textSoft}>{t('cardWeek')}</Txt>
        <Txt weight="bold" size={16}>{formatIls(earnings.result.amountAgorot)}</Txt>
      </View>

      <View style={styles.todayRow}>
        <Txt weight="bold" size={16}>{t('cardToday')}</Txt>
        {due.length > 0 ? (
          <Txt size={14} color={colors.textSoft} style={{ flex: 1 }}>{t('cardTodayAmount', { amount: formatIls(earnedToday), max: formatIls(dayMax) })}</Txt>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <Pressable
          onPress={() => setAdding(true)}
          accessibilityRole="button"
          accessibilityLabel={t('actionTaskA11y', { name: child.name })}
          hitSlop={6}
          style={({ pressed }) => [styles.addPill, { borderColor: identity.border }, pressed && { opacity: 0.6 }]}
        >
          <Txt weight="bold" size={14} color={identity.name}>{t('parentTaskAdd')}</Txt>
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
        plan={todayPlan}
        onToggle={(task, next) => setTaskDone(familyId, child.id, today, task.id, next, uid)}
        oneTime={oneTimeToday}
        onToggleOneTime={(task, next) => setOneTimeTaskDone(familyId, task.id, uid, next, today)}
        onEditOneTime={setEditingOnce}
        rowTint={identity.soft}
      />

      <View style={styles.buttons}>
        <Pressable
          onPress={() => tap('heart')}
          accessibilityRole="button"
          accessibilityLabel={t('actionHeartA11y', { name: child.name })}
          style={({ pressed }) => [styles.heartButton, { backgroundColor: identity.heart }, pressed && styles.pressed]}
        >
          <Heart size={32} color="#FFFFFF" shine={false} />
          <Txt weight="bold" size={19} color="#FFFFFF">{t('giveHeart')}</Txt>
          {Array.from({ length: Math.min(bursts, 3) }, (_, i) => (
            <FloatUpHeart key={bursts - i} color={identity.heart} />
          ))}
        </Pressable>
        <Pressable
          onPress={() => tap('sad')}
          accessibilityRole="button"
          accessibilityLabel={t('actionReminderA11y', { name: child.name })}
          style={({ pressed }) => [styles.reminderButton, pressed && styles.pressed]}
        >
          <WarningMark size={28} />
          <Txt weight="bold" size={15} color={cardTask.reminderText}>{t('recordSad')}</Txt>
        </Pressable>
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
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 2, padding: 16, ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, lineHeight: 32 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  heartsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  reminders: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.sadSoft, borderRadius: radius.pill, paddingVertical: 5, paddingStart: 8, paddingEnd: 12 },
  money: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, marginTop: 12 },
  moneyLine: { width: 1.5, height: 20, marginHorizontal: 4 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, marginBottom: 10, marginHorizontal: 2 },
  addPill: { borderWidth: 1.5, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 13, minHeight: 34, justifyContent: 'center', backgroundColor: colors.card },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 8 },
  heartButton: { flex: 2, height: 74, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  reminderButton: { flex: 1, height: 74, borderRadius: 22, backgroundColor: colors.sadSoft, alignItems: 'center', justifyContent: 'center', gap: 3 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  burst: { position: 'absolute', top: 4 },
});
