import { useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { isTimeStr, TASK_WEEKDAYS } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import {
  changeTaskSchedule,
  createOneTimeTask,
  createTask,
  endTask,
  removeOneTimeTask,
  updateOneTimeTask,
  updateTaskInfo,
  useOneTimeTasks,
  useSummary,
  useTasks,
  type Child,
  type OneTimeTask,
  type Task,
  type TaskFields,
} from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { colors, fonts, radius } from '@/theme';
import { Flower } from './Art';
import { OneTimeTaskForm } from './OneTimeTasks';
import { Tabs } from './Tabs';
import { Button, Card, Txt } from './Ui';
import { SHEET_SCROLL, useSheetInsets } from '@/lib/useSheetBottomPadding';

type TaskKind = 'once' | 'recurring';

/**
 * Adding a task for a child (D94): **one-time** (the default, today pre-selected, unpaid) or
 * **recurring** (weekdays, part of the daily 4 ₪, starts tomorrow).
 */
export function NewTaskSheet({
  visible,
  familyId,
  childId,
  kids,
  uid,
  onClose,
}: {
  visible: boolean;
  familyId: string;
  childId: string;
  kids: Child[];
  uid: string;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {visible ? <NewTaskBody familyId={familyId} childId={childId} kids={kids} uid={uid} onClose={onClose} /> : null}
    </Modal>
  );
}

function NewTaskBody({ familyId, childId, kids, uid, onClose }: { familyId: string; childId: string; kids: Child[]; uid: string; onClose: () => void }) {
  const [kind, setKind] = useState<TaskKind>('once');
  const count = useTasks(familyId, childId).data.length;
  const today = israelDate();
  const header = (
    <Tabs
      tabs={[
        { key: 'once', label: t('taskKindOnce') },
        { key: 'recurring', label: t('taskKindRecurring') },
      ]}
      value={kind}
      onChange={setKind}
    />
  );
  return kind === 'once' ? (
    <OneTimeTaskForm
      task={null}
      childId={childId}
      kids={kids}
      today={today}
      header={header}
      onClose={onClose}
      onSave={(fields, assignTo) => {
        createOneTimeTask(familyId, assignTo, uid, fields);
        onClose();
      }}
    />
  ) : (
    <TaskEditor
      task={null}
      childId={childId}
      kids={kids}
      header={header}
      onClose={onClose}
      onSave={(fields, assignTo) => {
        createTask(familyId, assignTo, fields, count, uid);
        onClose();
      }}
    />
  );
}

/**
 * Parents manage a child's tasks in the app (D70, D94).
 *
 * **Recurring chores** (paid): names, labels and reminder times change in place. Weekday changes,
 * moving a chore to the other child and replacing it with another chore take effect tomorrow (the
 * chore ends today, a new version starts tomorrow); new chores start tomorrow; removing a chore also
 * takes effect tomorrow, so today's checkmark and money stay. Past days, checkmarks and money
 * already earned never change. However many chores a day has, a fully completed day is worth 4 ₪.
 *
 * **One-time tasks** (unpaid): listed while open and for a week after they were done; each can be
 * edited or removed, done or not.
 */
export function TaskManager({
  familyId,
  childId,
  childName,
  uid,
  kids = [],
}: {
  familyId: string;
  childId: string;
  childName: string;
  uid: string;
  /** all children, to assign a task to another child */
  kids?: Child[];
}) {
  const today = israelDate();
  // Chores that end today (removed, moved or re-scheduled) or earlier are no longer listed.
  const tasks = useTasks(familyId, childId).data.filter((task) => !task.endDate || task.endDate > today);
  const weekAgo = shortDateDaysAgo(today, 7);
  const oneTime = useOneTimeTasks(familyId, childId)
    .data.filter((task) => !task.deleted && (!task.done || (task.doneDate ?? task.date) >= weekAgo))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const paidThrough = useSummary(familyId, childId).data.paidThrough;
  const [editing, setEditing] = useState<Task | { replace: Task } | null>(null);
  const [editingOnce, setEditingOnce] = useState<OneTimeTask | null>(null);
  const [adding, setAdding] = useState(false);
  const allKids = kids.length ? kids : [{ id: childId, name: childName, order: 0 } as Child];

  return (
    <View style={{ gap: 12 }}>
      <Txt weight="bold" size={18}>{t('tasksTitle', { name: childName })}</Txt>
      <Button label={t('addTask')} color={colors.mint} textColor={colors.text} onPress={() => setAdding(true)} />

      <Txt weight="bold" color={colors.textSoft}>{t('recurringSection')}</Txt>
      {tasks.length === 0 ? (
        <Card style={styles.empty}>
          <Flower size={26} petal={colors.mint} />
          <Txt color={colors.textSoft}>{t('noTasksYet')}</Txt>
        </Card>
      ) : (
        tasks.map((task) => (
          <Pressable key={task.id} onPress={() => setEditing(task)} accessibilityRole="button">
            <Card style={styles.task}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt weight="bold" size={16}>{task.title}</Txt>
                <View style={styles.days}>
                  {TASK_WEEKDAYS.map((d) => (
                    <View key={d} style={[styles.dayPill, task.days.includes(d) && styles.dayPillOn]}>
                      <Txt size={12} weight="bold" color={task.days.includes(d) ? colors.text : colors.textSoft}>{WEEKDAY_SHORT[d]}</Txt>
                    </View>
                  ))}
                </View>
                <Txt size={13} color={colors.textSoft}>
                  {[
                    task.time,
                    task.reminderTime ? t('reminderAt', { time: task.reminderTime }) : t('noReminder'),
                    task.startDate > today ? t('taskStarts', { date: shortDate(task.startDate) }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
              </View>
              <Txt weight="medium" color={colors.heart}>{t('edit')}</Txt>
            </Card>
          </Pressable>
        ))
      )}

      <Txt weight="bold" color={colors.textSoft}>{t('oneTimeSection')}</Txt>
      {oneTime.length === 0 ? (
        <Card style={styles.empty}>
          <Flower size={26} petal={colors.butter} />
          <Txt color={colors.textSoft}>{t('oneTimeEmpty')}</Txt>
        </Card>
      ) : (
        oneTime.map((task) => (
          <Pressable key={task.id} onPress={() => setEditingOnce(task)} accessibilityRole="button" accessibilityLabel={`${t('editOneTime')}: ${task.title}`}>
            <Card style={[styles.task, task.done && { opacity: 0.6 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt weight="bold" size={16} style={task.done ? styles.struck : undefined}>{task.title}</Txt>
                <Txt size={13} color={colors.textSoft}>
                  {[
                    task.done && task.doneDate ? t('oneTimeDoneOn', { date: shortDate(task.doneDate) }) : task.date === today ? t('today') : shortDate(task.date),
                    !task.done && task.date < today ? t('carriedFrom', { date: shortDate(task.date) }) : null,
                    task.reminderTime ? t('reminderAt', { time: task.reminderTime }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
              </View>
              <Txt weight="medium" color={colors.heart}>{t('edit')}</Txt>
            </Card>
          </Pressable>
        ))
      )}

      <NewTaskSheet visible={adding} familyId={familyId} childId={childId} kids={allKids} uid={uid} onClose={() => setAdding(false)} />

      <Modal visible={editingOnce != null} transparent animationType="slide" onRequestClose={() => setEditingOnce(null)}>
        {editingOnce != null ? (
          <OneTimeTaskForm
            task={editingOnce}
            childId={childId}
            kids={allKids}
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

      <Modal visible={editing != null} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        {editing != null ? (
          'replace' in editing ? (
            <TaskEditor
              task={null}
              replacing={editing.replace}
              childId={editing.replace.childId}
              kids={[]}
              onClose={() => setEditing(null)}
              onSave={(fields) => {
                // The old chore counts through today; the new one starts tomorrow in its place.
                changeTaskSchedule(familyId, editing.replace, fields, uid);
                setEditing(null);
              }}
            />
          ) : (
            <TaskEditor
              task={editing}
              childId={childId}
              kids={kids}
              onClose={() => setEditing(null)}
              onSave={(fields, assignTo) => {
                const daysChanged = [...fields.days].sort().join() !== [...editing.days].sort().join();
                const moved = assignTo !== editing.childId;
                // Moving to the other child: put it at the end of her list.
                if (moved) changeTaskSchedule(familyId, editing, fields, uid, assignTo, 100 + editing.order);
                else if (daysChanged) changeTaskSchedule(familyId, editing, fields, uid);
                else updateTaskInfo(familyId, editing.id, fields, uid);
                setEditing(null);
              }}
              onReplace={() => setEditing({ replace: editing })}
              onRemove={() =>
                Alert.alert(t('removeTaskTitle', { title: editing.title }), t('removeTaskBody'), [
                  { text: t('cancel'), style: 'cancel' },
                  {
                    text: t('removeTask'),
                    style: 'destructive',
                    onPress: () => {
                      endTask(familyId, editing, uid, paidThrough);
                      setEditing(null);
                    },
                  },
                ])
              }
            />
          )
        ) : null}
      </Modal>
    </View>
  );
}

function shortDateDaysAgo(today: string, days: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

function TaskEditor({
  task,
  replacing,
  childId,
  kids,
  header,
  onSave,
  onReplace,
  onRemove,
  onClose,
}: {
  task: Task | null;
  /** replacing this chore with another one: it counts through today, the new one starts tomorrow */
  replacing?: Task;
  childId: string;
  kids: Child[];
  header?: ReactNode;
  onSave: (fields: TaskFields, assignTo: string) => void;
  onReplace?: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const sheet = useSheetInsets();
  const base = task ?? replacing ?? null;
  const [assignTo, setAssignTo] = useState(task?.childId ?? childId);
  const [title, setTitle] = useState(task?.title ?? '');
  const [label, setLabel] = useState(task?.time ?? '');
  const [days, setDays] = useState<number[]>(base ? [...base.days] : [...TASK_WEEKDAYS]);
  const [remind, setRemind] = useState<'yes' | 'no'>(base && !base.reminderTime ? 'no' : 'yes');
  const [time, setTime] = useState(base?.reminderTime ?? '19:30');
  const [error, setError] = useState<string | null>(null);

  function toggleDay(d: number) {
    setDays((current) => (current.includes(d) ? current.filter((x) => x !== d) : [...current, d]));
    setError(null);
  }

  function save() {
    if (!title.trim()) return setError(t('taskTitleRequired'));
    if (days.length === 0) return setError(t('chooseDays'));
    if (remind === 'yes' && !isTimeStr(time.trim())) return setError(t('invalidTime'));
    onSave({ title, time: label, reminderTime: remind === 'yes' ? time.trim() : null, days }, assignTo);
  }

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior="padding" style={[styles.wrap, { paddingTop: sheet.top }]}>
        <ScrollView style={[styles.sheet, SHEET_SCROLL]} contentContainerStyle={[styles.sheetContent, { paddingBottom: sheet.bottom }]} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={19}>{replacing ? t('replaceTaskTitle', { title: replacing.title }) : task ? t('editTask') : t('addTask')}</Txt>
          {header}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('taskTitlePlaceholder')}
            placeholderTextColor={colors.textSoft}
            maxLength={80}
            accessibilityLabel={t('taskTitlePlaceholder')}
            style={styles.input}
          />
          <TextInput value={label} onChangeText={setLabel} placeholder={t('taskLabelPlaceholder')} placeholderTextColor={colors.textSoft} maxLength={60} style={styles.input} />

          {kids.length > 1 ? (
            <>
              <Txt weight="medium">{t('assignTo')}</Txt>
              <Tabs tabs={kids.map((kid) => ({ key: kid.id, label: kid.name }))} value={assignTo} onChange={setAssignTo} />
            </>
          ) : null}

          <Txt weight="medium">{t('taskDaysLabel')}</Txt>
          <View style={styles.days}>
            {TASK_WEEKDAYS.map((d) => (
              <Pressable key={d} onPress={() => toggleDay(d)} style={[styles.dayChip, days.includes(d) && styles.dayChipOn]}>
                <Txt weight="bold">{WEEKDAY_SHORT[d]}</Txt>
              </Pressable>
            ))}
          </View>

          <Txt weight="medium">{t('taskReminderLabel')}</Txt>
          <Tabs
            tabs={[
              { key: 'yes', label: t('withReminder') },
              { key: 'no', label: t('noReminder') },
            ]}
            value={remind}
            onChange={setRemind}
          />
          {remind === 'yes' ? (
            <TextInput
              value={time}
              onChangeText={(v) => {
                setTime(v);
                setError(null);
              }}
              placeholder={t('reminderTimePlaceholder')}
              placeholderTextColor={colors.textSoft}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              style={[styles.input, styles.ltr]}
            />
          ) : null}

          <Txt size={13} color={colors.textSoft}>
            {replacing ? t('replaceTaskNote', { title: replacing.title }) : task ? t('scheduleChangeNote') : t('newTaskNote')}
          </Txt>
          {error ? <Txt color={colors.heart}>{error}</Txt> : null}
          <View style={styles.row}>
            <Button label={t('save')} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
          {onReplace ? (
            <Pressable onPress={onReplace} hitSlop={12} style={{ alignSelf: 'center' }} accessibilityRole="button">
              <Txt weight="medium" color={colors.heart}>{t('replaceTask')}</Txt>
            </Pressable>
          ) : null}
          {onRemove ? (
            <Pressable onPress={onRemove} hitSlop={12} style={{ alignSelf: 'center' }} accessibilityRole="button">
              <Txt weight="medium" color={colors.sad}>{t('removeTask')}</Txt>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  empty: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  days: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  dayPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.background },
  dayPillOn: { backgroundColor: colors.mint },
  dayChip: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.background },
  dayChipOn: { backgroundColor: colors.mint },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 0 },
  sheetContent: { gap: 12 },
  input: { height: 52, borderRadius: radius.md, backgroundColor: colors.background, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  ltr: { writingDirection: 'ltr' },
  row: { flexDirection: 'row', gap: 12 },
  struck: { textDecorationLine: 'line-through' },
});
