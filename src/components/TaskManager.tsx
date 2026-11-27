import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { isTimeStr, TASK_WEEKDAYS } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import { changeTaskSchedule, createTask, endTask, updateTaskInfo, useTasks, type Task, type TaskFields } from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { colors, fonts, radius } from '@/theme';
import { Flower } from './Art';
import { Tabs } from './Tabs';
import { Button, Card, Txt } from './Ui';

/**
 * Parents manage a child's tasks in the app. Names, labels and reminder times change in place;
 * a weekday change ends the task today and starts a new version tomorrow, so past days and
 * paid weeks never change.
 */
export function TaskManager({ familyId, childId, childName, uid }: { familyId: string; childId: string; childName: string; uid: string }) {
  const today = israelDate();
  const tasks = useTasks(familyId, childId).data.filter((task) => !task.endDate || task.endDate > today);
  const [editing, setEditing] = useState<Task | 'new' | null>(null);

  return (
    <View style={{ gap: 12 }}>
      <Txt weight="bold" size={18}>{t('tasksTitle', { name: childName })}</Txt>
      {tasks.length === 0 ? (
        <Card style={styles.empty}>
          <Flower size={26} petal={colors.mint} />
          <Txt color={colors.textSoft}>{t('noTasksYet')}</Txt>
        </Card>
      ) : (
        tasks.map((task) => (
          <Pressable key={task.id} onPress={() => setEditing(task)}>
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
      <Button label={t('addTask')} color={colors.mint} textColor={colors.text} onPress={() => setEditing('new')} />

      <Modal visible={editing != null} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        {editing != null ? (
          <TaskEditor
            task={editing === 'new' ? null : editing}
            onClose={() => setEditing(null)}
            onSave={(fields) => {
              if (editing === 'new') {
                createTask(familyId, childId, fields, tasks.length, uid);
              } else {
                const daysChanged = [...fields.days].sort().join() !== [...editing.days].sort().join();
                if (daysChanged) changeTaskSchedule(familyId, editing, fields, uid);
                else updateTaskInfo(familyId, editing.id, fields, uid);
              }
              setEditing(null);
            }}
            onRemove={
              editing === 'new'
                ? undefined
                : () =>
                    Alert.alert(t('removeTask'), t('removeTaskBody'), [
                      { text: t('cancel'), style: 'cancel' },
                      {
                        text: t('removeTask'),
                        style: 'destructive',
                        onPress: () => {
                          endTask(familyId, editing.id, uid);
                          setEditing(null);
                        },
                      },
                    ])
            }
          />
        ) : null}
      </Modal>
    </View>
  );
}

function TaskEditor({
  task,
  onSave,
  onRemove,
  onClose,
}: {
  task: Task | null;
  onSave: (fields: TaskFields) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [label, setLabel] = useState(task?.time ?? '');
  const [days, setDays] = useState<number[]>(task ? [...task.days] : [...TASK_WEEKDAYS]);
  const [remind, setRemind] = useState<'yes' | 'no'>(task && !task.reminderTime ? 'no' : 'yes');
  const [time, setTime] = useState(task?.reminderTime ?? '19:30');
  const [error, setError] = useState<string | null>(null);

  function toggleDay(d: number) {
    setDays((current) => (current.includes(d) ? current.filter((x) => x !== d) : [...current, d]));
    setError(null);
  }

  function save() {
    if (!title.trim()) return setError(t('taskTitleRequired'));
    if (days.length === 0) return setError(t('chooseDays'));
    if (remind === 'yes' && !isTimeStr(time.trim())) return setError(t('invalidTime'));
    onSave({ title, time: label, reminderTime: remind === 'yes' ? time.trim() : null, days });
  }

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <View style={styles.sheet}>
          <Txt weight="bold" size={19}>{task ? t('editTask') : t('addTask')}</Txt>
          <TextInput value={title} onChangeText={setTitle} placeholder={t('taskTitlePlaceholder')} placeholderTextColor={colors.textSoft} maxLength={80} style={styles.input} />
          <TextInput value={label} onChangeText={setLabel} placeholder={t('taskLabelPlaceholder')} placeholderTextColor={colors.textSoft} maxLength={60} style={styles.input} />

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

          {task ? <Txt size={13} color={colors.textSoft}>{t('scheduleChangeNote')}</Txt> : null}
          {error ? <Txt color={colors.heart}>{error}</Txt> : null}
          <View style={styles.row}>
            <Button label={t('save')} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
          {onRemove ? (
            <Pressable onPress={onRemove} hitSlop={8} style={{ alignSelf: 'center' }}>
              <Txt weight="medium" color={colors.textSoft}>{t('removeTask')}</Txt>
            </Pressable>
          ) : null}
        </View>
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
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 32, gap: 12 },
  input: { height: 52, borderRadius: radius.md, backgroundColor: colors.background, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  ltr: { writingDirection: 'ltr' },
  row: { flexDirection: 'row', gap: 12 },
});
