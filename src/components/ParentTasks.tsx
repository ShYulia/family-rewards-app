import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { addDays, weekdayOf } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import {
  createParentTask,
  deleteParentTask,
  setParentTaskDone,
  updateParentTask,
  useParentTasks,
  type Member,
} from '@/lib/data';
import { israelDate, israelTime, shortDate } from '@/lib/dates';
import { dayAndTime, dayLabel } from '@/lib/format';
import {
  canManageParentTask,
  canToggleParentTask,
  groupParentTasks,
  isOverdue,
  parseParentTaskInput,
  type ParentTask,
} from '@/lib/parentTasks';
import { colors, fonts, radius } from '@/theme';
import { Tabs } from './Tabs';
import { Button, Card, Txt } from './Ui';

const TASK_ACCENT = '#5B8DB8';
const TASK_SOFT = '#EAF3FB';
const OVERDUE = '#C4572E';
const OVERDUE_SOFT = '#FDEDE6';

/** "היום · 16:00", "מחר · 16:00", "יום רביעי 09.12 · 16:00" (Israel time). */
function dueText(due: Date, now: Date): string {
  const date = israelDate(due);
  const today = israelDate(now);
  const day = date === today ? t('today') : date === addDays(today, 1) ? t('tomorrow') : dayLabel(date);
  return `${day} · ${israelTime(due)}`;
}

/**
 * A parent's to-do list (D88, D89): "המשימות שלי" on that parent's home screen, and the same list
 * for the Super Admin (Mom), who manages it. Open tasks first (overdue ones highlighted, never
 * removed), then a separate history of completed ones. Nothing here touches the children.
 */
export function ParentTasksPanel({
  familyId,
  uid,
  superAdmin,
  assigneeUid,
  heading,
  members,
  now: fixedNow,
}: {
  familyId: string;
  uid: string;
  superAdmin: boolean;
  assigneeUid: string;
  heading: string;
  members: Record<string, Member>;
  /** for previews and tests; otherwise the clock, refreshed every minute so "באיחור" appears on time */
  now?: Date;
}) {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    if (fixedNow) return;
    const timer = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(timer);
  }, [fixedNow]);
  const now = fixedNow ?? clock;
  const tasks = useParentTasks(familyId, assigneeUid);
  const { open, done } = groupParentTasks(tasks.data);
  const [editing, setEditing] = useState<ParentTask | 'new' | null>(null);
  const [showDone, setShowDone] = useState(false);
  const mine = assigneeUid === uid;
  const assigneeName = members[assigneeUid]?.displayName ?? '';
  const name = (id: string | null) => (id ? members[id]?.displayName ?? '' : '');
  const canAdd = superAdmin || mine;
  const overdueCount = open.filter((task) => isOverdue(task, now)).length;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt weight="bold" size={20}>{heading}</Txt>
          <Txt size={14} color={colors.textSoft}>
            {open.length === 0 ? t('parentTasksNoneOpen') : t('parentTasksOpenCount', { count: open.length })}
            {overdueCount > 0 ? ` · ${t('parentTasksOverdueCount', { count: overdueCount })}` : ''}
          </Txt>
        </View>
        {canAdd ? (
          <Button label={t('parentTaskAdd')} color={TASK_ACCENT} onPress={() => setEditing('new')} style={styles.addButton} textStyle={{ fontSize: 15 }} />
        ) : null}
      </View>

      {open.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          now={now}
          uid={uid}
          superAdmin={superAdmin}
          createdByName={task.createdBy !== assigneeUid ? name(task.createdBy) : null}
          onToggle={() => setParentTaskDone(familyId, task.id, uid, true)}
          onEdit={() => setEditing(task)}
        />
      ))}

      {done.length > 0 ? (
        <Pressable onPress={() => setShowDone((v) => !v)} accessibilityRole="button" style={styles.historyToggle} hitSlop={6}>
          <Txt weight="medium" color={TASK_ACCENT}>{t('parentTasksDoneHistory', { count: done.length })} {showDone ? '▴' : '▾'}</Txt>
        </Pressable>
      ) : null}
      {showDone
        ? done.map((task) => (
            <View key={task.id} style={styles.doneRow}>
              <View style={[styles.check, styles.checkOn]}>
                <Txt weight="bold" color="#FFFFFF">✓</Txt>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={styles.struck} color={colors.textSoft}>{task.title}</Txt>
                <Txt size={13} color={colors.textSoft}>
                  {t('parentTaskDoneBy', { who: name(task.doneBy), when: task.doneAt ? dayAndTime(israelDate(task.doneAt), task.doneAt, now) : t('justNow') })}
                </Txt>
              </View>
              {canToggleParentTask(task, uid, superAdmin) ? (
                <Pressable onPress={() => setParentTaskDone(familyId, task.id, uid, false)} hitSlop={8} accessibilityRole="button">
                  <Txt size={14} weight="medium" color={colors.textSoft}>{t('parentTaskReopen')}</Txt>
                </Pressable>
              ) : null}
            </View>
          ))
        : null}

      <ParentTaskSheet
        task={editing === 'new' ? null : editing}
        visible={editing !== null}
        assigneeName={assigneeName}
        forSelf={mine}
        now={now}
        canDelete={editing !== null && editing !== 'new' && canManageParentTask(editing, uid, superAdmin)}
        onClose={() => setEditing(null)}
        onSave={(fields) => {
          if (editing === 'new') createParentTask(familyId, assigneeUid, uid, fields);
          else if (editing) updateParentTask(familyId, editing.id, uid, fields);
          setEditing(null);
        }}
        onDelete={() => {
          if (editing && editing !== 'new') deleteParentTask(familyId, editing.id, uid);
          setEditing(null);
        }}
      />
    </Card>
  );
}

function TaskRow({
  task,
  now,
  uid,
  superAdmin,
  createdByName,
  onToggle,
  onEdit,
}: {
  task: ParentTask;
  now: Date;
  uid: string;
  superAdmin: boolean;
  createdByName: string | null;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const overdue = isOverdue(task, now);
  const manage = canManageParentTask(task, uid, superAdmin);
  const toggle = canToggleParentTask(task, uid, superAdmin);
  return (
    <View style={[styles.row, overdue && styles.rowOverdue]}>
      <Pressable
        onPress={toggle ? onToggle : undefined}
        disabled={!toggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: false, disabled: !toggle }}
        accessibilityLabel={`${t('parentTaskMarkDone')}: ${task.title}`}
        hitSlop={10}
        style={({ pressed }) => [styles.check, overdue && { borderColor: OVERDUE }, pressed && { opacity: 0.6 }]}
      />
      <Pressable onPress={manage ? onEdit : undefined} disabled={!manage} style={{ flex: 1, gap: 3 }} accessibilityRole={manage ? 'button' : undefined}>
        <Txt weight="bold" size={17}>{task.title}</Txt>
        {task.description ? <Txt size={15} color={colors.textSoft}>{task.description}</Txt> : null}
        {task.dueAt ? (
          <View style={styles.dueLine}>
            <Txt size={14} weight="medium" color={overdue ? OVERDUE : TASK_ACCENT}>🕓 {dueText(task.dueAt, now)}</Txt>
            {overdue ? (
              <View style={styles.overdueBadge}>
                <Txt size={12} weight="bold" color={OVERDUE}>{t('parentTaskOverdue')}</Txt>
              </View>
            ) : null}
          </View>
        ) : null}
        <Txt size={12} color={colors.textSoft}>
          {[createdByName ? t('parentTaskFrom', { who: createdByName }) : null, task.dueAt && !overdue ? t('parentTaskPushNote') : null, task.pending ? t('pendingSync') : null]
            .filter(Boolean)
            .join(' · ')}
        </Txt>
      </Pressable>
      {manage ? (
        <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('parentTaskEdit')}>
          <Txt weight="medium" color={TASK_ACCENT}>{t('edit')}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const DATE_CHOICES = 14;

/** Add or edit a parent task: title (required), optional description, optional date and time. */
export function ParentTaskSheet(props: {
  visible: boolean;
  task: ParentTask | null;
  assigneeName: string;
  forSelf: boolean;
  canDelete: boolean;
  now: Date;
  onSave: (fields: { title: string; description: string; dueAt: Date | null }) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {props.visible ? <SheetBody {...props} /> : null}
    </Modal>
  );
}

function SheetBody({
  task,
  assigneeName,
  forSelf,
  canDelete,
  now,
  onSave,
  onDelete,
  onClose,
}: {
  task: ParentTask | null;
  assigneeName: string;
  forSelf: boolean;
  canDelete: boolean;
  now: Date;
  onSave: (fields: { title: string; description: string; dueAt: Date | null }) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const today = israelDate(now);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [withDue, setWithDue] = useState<'no' | 'yes'>(task?.dueAt ? 'yes' : 'no');
  const [date, setDate] = useState(task?.dueAt ? israelDate(task.dueAt) : today);
  const [time, setTime] = useState(task?.dueAt ? israelTime(task.dueAt) : '');
  const [error, setError] = useState<string | null>(null);
  const dates = Array.from({ length: DATE_CHOICES }, (_, i) => addDays(today, i));
  if (!dates.includes(date)) dates.unshift(date); // an overdue task keeps its own date

  function save() {
    const parsed = parseParentTaskInput(title, { date: withDue === 'yes' ? date : null, time });
    if (!parsed.ok) {
      setError(t(parsed.error === 'titleRequired' ? 'taskTitleRequired' : parsed.error === 'timeRequired' ? 'parentTaskTimeRequired' : 'invalidTime'));
      return;
    }
    onSave({ title, description, dueAt: parsed.dueAt });
  }

  function confirmDelete() {
    Alert.alert(t('parentTaskDeleteTitle'), task?.title ?? '', [
      { text: t('cancel'), style: 'cancel' },
      { text: t('parentTaskDelete'), style: 'destructive', onPress: onDelete },
    ]);
  }

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <ScrollView style={styles.sheet} contentContainerStyle={{ gap: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={19}>
            {task ? t('parentTaskEdit') : forSelf ? t('parentTaskNewMine') : t('parentTaskNewFor', { name: assigneeName })}
          </Txt>
          <Txt weight="medium" size={15}>
            {t('parentTaskTitleLabel')}
            <Txt weight="bold" color={colors.sad}> *</Txt>
          </Txt>
          <TextInput
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              setError(null);
            }}
            placeholder={t('parentTaskTitlePlaceholder')}
            placeholderTextColor={colors.textSoft}
            maxLength={80}
            accessibilityLabel={t('parentTaskTitleLabel')}
            style={styles.input}
          />
          <Txt weight="medium" size={15}>{t('parentTaskDescriptionLabel')}</Txt>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={t('parentTaskDescriptionPlaceholder')}
            placeholderTextColor={colors.textSoft}
            maxLength={500}
            multiline
            accessibilityLabel={t('parentTaskDescriptionLabel')}
            style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
          />
          <Tabs
            tabs={[
              { key: 'no', label: t('parentTaskNoDue') },
              { key: 'yes', label: t('parentTaskWithDue') },
            ]}
            value={withDue}
            onChange={(v) => {
              setWithDue(v);
              setError(null);
            }}
          />
          {withDue === 'yes' ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {dates.map((d) => (
                  <Pressable key={d} onPress={() => setDate(d)} style={[styles.dateChip, d === date && styles.dateChipOn]} accessibilityRole="button" accessibilityState={{ selected: d === date }}>
                    <Txt weight="bold" size={14}>{d === today ? t('today') : WEEKDAY_SHORT[weekdayOf(d)]}</Txt>
                    <Txt size={12} color={colors.textSoft}>{shortDate(d)}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
              <TextInput
                value={time}
                onChangeText={(v) => {
                  setTime(v);
                  setError(null);
                }}
                placeholder={t('parentTaskTimePlaceholder')}
                placeholderTextColor={colors.textSoft}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                accessibilityLabel={t('parentTaskTimePlaceholder')}
                style={[styles.input, styles.ltr]}
              />
              <Txt size={13} color={colors.textSoft}>{forSelf ? t('parentTaskPushInfoMine') : t('parentTaskPushInfo', { name: assigneeName })}</Txt>
            </>
          ) : (
            <Txt size={13} color={colors.textSoft}>{t('parentTaskNoDueInfo')}</Txt>
          )}
          {error ? <Txt color={colors.heart}>{error}</Txt> : null}
          <View style={styles.buttons}>
            <Button label={t('save')} color={TASK_ACCENT} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
          {canDelete ? (
            <Pressable onPress={confirmDelete} hitSlop={8} style={{ alignSelf: 'center' }} accessibilityRole="button">
              <Txt weight="medium" color={colors.sad}>{t('parentTaskDelete')}</Txt>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, borderWidth: 1.5, borderColor: '#CFE2F3' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addButton: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 40 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: TASK_SOFT, borderRadius: radius.md, padding: 12 },
  rowOverdue: { backgroundColor: OVERDUE_SOFT, borderWidth: 1.5, borderColor: '#F3C2AE' },
  check: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: TASK_ACCENT, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  checkOn: { backgroundColor: colors.success, borderColor: colors.success },
  dueLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  overdueBadge: { backgroundColor: '#FFFFFF', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1, borderWidth: 1, borderColor: OVERDUE },
  historyToggle: { alignSelf: 'flex-start', paddingVertical: 4 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, paddingHorizontal: 4 },
  struck: { textDecorationLine: 'line-through' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexGrow: 0, maxHeight: '90%', backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  input: { borderRadius: radius.md, backgroundColor: colors.background, padding: 14, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  dateChip: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.background, minWidth: 56 },
  dateChipOn: { backgroundColor: '#D6E8F7', borderWidth: 1.5, borderColor: TASK_ACCENT },
  buttons: { flexDirection: 'row', gap: 12 },
});
