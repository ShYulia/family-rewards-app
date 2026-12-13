import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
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
import { Icon } from './KidBadge';
import { Button, Txt } from './Ui';

const TASK_ACCENT = colors.link;
const OVERDUE = colors.overdue;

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
  collapsible = false,
}: {
  familyId: string;
  uid: string;
  superAdmin: boolean;
  assigneeUid: string;
  heading: string;
  members: Record<string, Member>;
  /** for previews and tests; otherwise the clock, refreshed every minute so "באיחור" appears on time */
  now?: Date;
  /** home screen: one line (title, counts) that opens on tap */
  collapsible?: boolean;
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
  const [expanded, setExpanded] = useState(!collapsible);
  const mine = assigneeUid === uid;
  const assigneeName = members[assigneeUid]?.displayName ?? '';
  const name = (id: string | null) => (id ? members[id]?.displayName ?? '' : '');
  const canAdd = superAdmin || mine;
  const overdueCount = open.filter((task) => isOverdue(task, now)).length;

  const summary = (
    <Txt size={14} color={colors.textSoft}>
      {open.length === 0 ? t('parentTasksNoneOpen') : t('parentTasksOpenCount', { count: open.length })}
      {overdueCount > 0 ? <Txt size={14} color={OVERDUE}>{` · ${t('parentTasksOverdueCount', { count: overdueCount })}`}</Txt> : null}
    </Txt>
  );

  if (!expanded) {
    return (
      <Pressable
        onPress={() => setExpanded(true)}
        accessibilityRole="button"
        accessibilityState={{ expanded: false }}
        style={({ pressed }) => [styles.header, styles.collapsed, pressed && { opacity: 0.7 }]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Txt weight="medium" size={18}>{heading}</Txt>
          {summary}
        </View>
        <Icon name="chevronDown" size={20} color={colors.textSoft} />
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          onPress={collapsible ? () => setExpanded(false) : undefined}
          disabled={!collapsible}
          accessibilityRole={collapsible ? 'button' : undefined}
          accessibilityState={collapsible ? { expanded: true } : undefined}
          style={{ flex: 1, gap: 2, minHeight: 44, justifyContent: 'center' }}
        >
          <Txt weight="medium" size={18}>{heading}</Txt>
          {summary}
        </Pressable>
        {canAdd ? (
          <Pressable onPress={() => setEditing('new')} accessibilityRole="button" accessibilityLabel={t('parentTaskAdd')} hitSlop={6} style={styles.addButton}>
            <Txt weight="medium" color={TASK_ACCENT}>{t('parentTaskAdd')}</Txt>
          </Pressable>
        ) : null}
        {collapsible ? (
          <Pressable onPress={() => setExpanded(false)} accessibilityRole="button" accessibilityLabel={t('noticeHide')} hitSlop={10} style={styles.iconButton}>
            <Icon name="chevronUp" size={20} color={colors.textSoft} />
          </Pressable>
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
        <Pressable onPress={() => setShowDone((v) => !v)} accessibilityRole="button" style={styles.historyToggle} hitSlop={12}>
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
                <Pressable onPress={() => setParentTaskDone(familyId, task.id, uid, false)} hitSlop={12} accessibilityRole="button">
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
    </View>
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
        hitSlop={11}
        style={({ pressed }) => [styles.check, overdue && { borderColor: OVERDUE }, pressed && { opacity: 0.6 }]}
      />
      <Pressable onPress={manage ? onEdit : undefined} disabled={!manage} style={{ flex: 1, gap: 3 }} accessibilityRole={manage ? 'button' : undefined}>
        <Txt size={16}>{task.title}</Txt>
        {task.description ? <Txt size={15} color={colors.textSoft}>{task.description}</Txt> : null}
        {task.dueAt ? (
          <View style={styles.dueLine}>
            <Icon name="bell" size={13} color={overdue ? OVERDUE : colors.textSoft} />
            <Txt size={13} color={overdue ? OVERDUE : colors.textSoft}>{dueText(task.dueAt, now)}</Txt>
            {overdue ? <Txt size={13} color={OVERDUE}>·</Txt> : null}
            {overdue ? <Txt size={13} weight="medium" color={OVERDUE}>{t('parentTaskOverdue')}</Txt> : null}
          </View>
        ) : null}
        <Txt size={12} color={colors.textSoft}>
          {[createdByName ? t('parentTaskFrom', { who: createdByName }) : null, task.dueAt && !overdue ? t('parentTaskPushNote') : null, task.pending ? t('pendingSync') : null]
            .filter(Boolean)
            .join(' · ')}
        </Txt>
      </Pressable>
      {manage ? (
        <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('parentTaskEdit')} style={styles.more}>
          <Icon name="more" size={20} color={colors.textSoft} />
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
      <KeyboardAvoidingView behavior="padding" style={styles.wrap}>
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
            <Button label={t('save')} color={colors.text} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
          {canDelete ? (
            <Pressable onPress={confirmDelete} hitSlop={12} style={{ alignSelf: 'center' }} accessibilityRole="button">
              <Txt weight="medium" color={colors.sad}>{t('parentTaskDelete')}</Txt>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  collapsed: { minHeight: 56 },
  addButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  iconButton: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  more: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 7 },
  rowOverdue: {},
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.9, borderColor: colors.ring, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkOn: { backgroundColor: colors.success, borderColor: colors.success },
  dueLine: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  historyToggle: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, paddingHorizontal: 4 },
  struck: { textDecorationLine: 'line-through' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexGrow: 0, maxHeight: '90%', backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  input: { borderRadius: radius.md, backgroundColor: colors.background, padding: 14, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  dateChip: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.background, minWidth: 56 },
  dateChipOn: { backgroundColor: colors.linkSoft, borderWidth: 1.5, borderColor: TASK_ACCENT },
  buttons: { flexDirection: 'row', gap: 12 },
});
