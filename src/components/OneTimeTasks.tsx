import { useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { addDays, isTimeStr, weekdayOf } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import type { Child, OneTimeTask, OneTimeTaskFields } from '@/lib/data';
import { shortDate } from '@/lib/dates';
import { colors, fonts, radius } from '@/theme';
import { Tabs } from './Tabs';
import { Button, Txt } from './Ui';
import { useSheetInsets } from '@/lib/useSheetBottomPadding';

/** Today and the next 13 days, Friday and Saturday included (one-time tasks are unpaid, D94). */
const DATE_CHOICES = 14;

/**
 * Add or edit a child's one-time task (משימה חד-פעמית, D94): a title, a date (today by default),
 * and an optional reminder time. Editing also offers removal, done or not.
 */
export function OneTimeTaskForm({
  task,
  childId,
  kids,
  today,
  header,
  onSave,
  onRemove,
  onClose,
}: {
  task: OneTimeTask | null;
  childId: string;
  kids: Child[];
  today: string;
  /** e.g. the one-time / recurring switch when adding */
  header?: ReactNode;
  onSave: (fields: OneTimeTaskFields, childId: string) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const sheet = useSheetInsets();
  const [assignTo, setAssignTo] = useState(task?.childId ?? childId);
  const [title, setTitle] = useState(task?.title ?? '');
  const [date, setDate] = useState(task && task.date > today ? task.date : today);
  const [remind, setRemind] = useState<'yes' | 'no'>(task?.reminderTime ? 'yes' : 'no');
  const [time, setTime] = useState(task?.reminderTime ?? '');
  const [error, setError] = useState<string | null>(null);
  const dates = Array.from({ length: DATE_CHOICES }, (_, i) => addDays(today, i));

  function save() {
    if (!title.trim()) return setError(t('taskTitleRequired'));
    if (remind === 'yes' && !isTimeStr(time.trim())) return setError(t('invalidTime'));
    onSave({ title, date, reminderTime: remind === 'yes' ? time.trim() : null }, assignTo);
  }

  function confirmRemove() {
    if (!onRemove || !task) return;
    Alert.alert(t('removeOneTimeTitle', { title: task.title }), t('removeOneTimeBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('removeOneTime'), style: 'destructive', onPress: onRemove },
    ]);
  }

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior="padding" style={[styles.wrap, { paddingTop: sheet.top }]}>
        <ScrollView style={styles.sheet} contentContainerStyle={{ gap: 12, paddingBottom: sheet.bottom }} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={19}>{task ? t('editOneTime') : t('addTask')}</Txt>
          {header}
          <TextInput
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              setError(null);
            }}
            placeholder={t('taskTitlePlaceholder')}
            placeholderTextColor={colors.textSoft}
            maxLength={80}
            accessibilityLabel={t('taskTitlePlaceholder')}
            style={styles.input}
          />

          {kids.length > 1 && !task ? (
            <>
              <Txt weight="medium">{t('assignTo')}</Txt>
              <Tabs tabs={kids.map((kid) => ({ key: kid.id, label: kid.name }))} value={assignTo} onChange={setAssignTo} />
            </>
          ) : null}

          <Txt weight="medium">{t('oneTimeWhen')}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {dates.map((d) => (
              <Pressable
                key={d}
                onPress={() => setDate(d)}
                style={[styles.dateChip, d === date && styles.dateChipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: d === date }}
                accessibilityLabel={d === today ? t('today') : `${WEEKDAY_SHORT[weekdayOf(d)]} ${shortDate(d)}`}
              >
                <Txt weight="bold" size={14}>{d === today ? t('today') : WEEKDAY_SHORT[weekdayOf(d)]}</Txt>
                <Txt size={12} color={colors.textSoft}>{shortDate(d)}</Txt>
              </Pressable>
            ))}
          </ScrollView>

          <Txt weight="medium">{t('taskReminderLabel')}</Txt>
          <Tabs
            tabs={[
              { key: 'no', label: t('noReminder') },
              { key: 'yes', label: t('withReminder') },
            ]}
            value={remind}
            onChange={(v) => {
              setRemind(v);
              setError(null);
            }}
          />
          {remind === 'yes' ? (
            <>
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
                accessibilityLabel={t('reminderTimePlaceholder')}
                style={[styles.input, styles.ltr]}
              />
              <Txt size={13} color={colors.textSoft}>{t('oneTimeReminderNote')}</Txt>
            </>
          ) : null}

          <Txt size={13} color={colors.textSoft}>{t('oneTimeNote')}</Txt>
          {error ? <Txt color={colors.heart}>{error}</Txt> : null}
          <View style={styles.row}>
            <Button label={t('save')} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
          {onRemove && task ? (
            <Pressable onPress={confirmRemove} hitSlop={12} style={{ alignSelf: 'center' }} accessibilityRole="button">
              <Txt weight="medium" color={colors.sad}>{t('removeOneTime')}</Txt>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexGrow: 0, maxHeight: '92%', backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  input: { height: 52, borderRadius: radius.md, backgroundColor: colors.background, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  ltr: { writingDirection: 'ltr' },
  dateChip: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.background, minWidth: 56 },
  dateChipOn: { backgroundColor: colors.mint, borderWidth: 1.5, borderColor: colors.success },
  row: { flexDirection: 'row', gap: 12 },
});
