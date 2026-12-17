import { router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { addDays, weekdayOf } from '@shared/week';
import { t, WEEKDAY_LONG, WEEKDAY_SHORT, type TranslationKey } from '@/i18n';
import {
  createParentTask,
  deleteParentTask,
  setParentTaskDone,
  setParentTaskReminder,
  updateParentTask,
  useParentTasks,
  type Member,
  type ParentTaskFields,
} from '@/lib/data';
import { israelDate, israelTime, shortDate } from '@/lib/dates';
import { dayAndTime } from '@/lib/format';
import {
  canChooseReminder,
  canManageParentTask,
  canToggleParentTask,
  createdByOther,
  DEFAULT_REMINDER,
  groupParentTasks,
  isOverdue,
  parseParentTaskInput,
  PLANNER_SECTIONS,
  plannerSections,
  REMINDER_CHOICES,
  type ParentTask,
  type PlannerSection,
  type ReminderMinutes,
} from '@/lib/parentTasks';
import { colors, fonts, planner, radius, shadow } from '@/theme';
import { Icon } from './KidBadge';
import { MonthPicker } from './MonthPicker';
import { Tabs } from './Tabs';
import { Button, Txt } from './Ui';
import { useSheetInsets } from '@/lib/useSheetBottomPadding';

/** The clock, refreshed every minute so "באיחור" appears on time; a fixed time for previews and tests. */
export function useNow(fixed?: Date): Date {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    if (fixed) return;
    const timer = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(timer);
  }, [fixed]);
  return fixed ?? clock;
}

const REMINDER_CHIP: Record<string, TranslationKey> = {
  none: 'reminderNone',
  0: 'reminderAtTime',
  10: 'reminder10',
  30: 'reminder30',
  60: 'reminder60',
  1440: 'reminderDay',
};
const REMINDER_META: Record<number, TranslationKey> = {
  0: 'reminderMetaAtTime',
  10: 'reminderMeta10',
  30: 'reminderMeta30',
  60: 'reminderMeta60',
  1440: 'reminderMetaDay',
};
const SECTION_TITLE: Record<PlannerSection, TranslationKey> = {
  overdue: 'plannerOverdue',
  today: 'plannerToday',
  tomorrow: 'plannerTomorrow',
  later: 'plannerLater',
  undated: 'plannerUndated',
};

/** "היום", "מחר" or "ה׳ 07.01" (Israel time). */
function dayText(date: string, today: string): string {
  if (date === today) return t('today');
  if (date === addDays(today, 1)) return t('tomorrow');
  return `${WEEKDAY_SHORT[weekdayOf(date)]} ${shortDate(date)}`;
}

// ---------- Which sheet is open ----------

type SheetState = { mode: 'new'; assigneeUid: string } | { mode: 'edit'; task: ParentTask } | { mode: 'view'; task: ParentTask } | null;

/**
 * The editor (whoever may edit the task), or the read-only sheet with "my reminder" (Dad on a task
 * Mom gave him, D98). One place, so the home cards and the planner behave the same.
 */
function TaskSheets({
  state,
  onClose,
  familyId,
  uid,
  superAdmin,
  members,
  now,
}: {
  state: SheetState;
  onClose: () => void;
  familyId: string;
  uid: string;
  superAdmin: boolean;
  members: Record<string, Member>;
  now: Date;
}) {
  const editing = state?.mode === 'edit' ? state.task : null;
  const assigneeUid = state?.mode === 'new' ? state.assigneeUid : editing?.assigneeUid ?? uid;
  return (
    <>
      <ParentTaskSheet
        visible={state?.mode === 'new' || state?.mode === 'edit'}
        task={editing}
        assigneeName={members[assigneeUid]?.displayName ?? ''}
        forSelf={assigneeUid === uid}
        canDelete={editing !== null && canManageParentTask(editing, uid, superAdmin)}
        now={now}
        onClose={onClose}
        onSave={(fields) => {
          if (state?.mode === 'new') createParentTask(familyId, state.assigneeUid, uid, fields);
          else if (editing) updateParentTask(familyId, editing.id, uid, fields);
          onClose();
        }}
        onDelete={() => {
          if (editing) deleteParentTask(familyId, editing.id, uid);
          onClose();
        }}
      />
      <AssignedTaskSheet
        task={state?.mode === 'view' ? state.task : null}
        creatorName={state?.mode === 'view' ? members[state.task.createdBy]?.displayName ?? '' : ''}
        canToggle={state?.mode === 'view' && canToggleParentTask(state.task, uid, superAdmin)}
        now={now}
        onReminder={(minutes) => {
          if (state?.mode === 'view') setParentTaskReminder(familyId, state.task.id, uid, minutes);
        }}
        onDone={() => {
          if (state?.mode === 'view') setParentTaskDone(familyId, state.task.id, uid, true);
          onClose();
        }}
        onClose={onClose}
      />
    </>
  );
}

function sheetFor(task: ParentTask, uid: string, superAdmin: boolean): SheetState {
  if (canManageParentTask(task, uid, superAdmin)) return { mode: 'edit', task };
  if (canChooseReminder(task, uid, superAdmin)) return { mode: 'view', task };
  return null;
}

// ---------- One task ----------

/**
 * One open task: tick on the circle; title; one quiet meta line (day and time, the thin bell with the
 * reminder, who created it when that wasn't the viewer); ⋮ only on tasks the viewer may edit. The
 * whole row opens the editor, or "my reminder" on a task from Mom.
 */
export function ParentTaskRow({
  task,
  now,
  uid,
  superAdmin,
  members,
  showDay,
  last,
  onToggle,
  onOpen,
  showMore = true,
}: {
  task: ParentTask;
  now: Date;
  uid: string;
  superAdmin: boolean;
  members: Record<string, Member>;
  /** the planner's "today" and "tomorrow" sections already say the day */
  showDay: boolean;
  last: boolean;
  onToggle: () => void;
  onOpen: (() => void) | null;
  /** the home cards leave out ⋮ (the row itself opens the task) to stay calm */
  showMore?: boolean;
}) {
  const overdue = isOverdue(task, now);
  const manage = canManageParentTask(task, uid, superAdmin);
  const toggle = canToggleParentTask(task, uid, superAdmin);
  const today = israelDate(now);
  const metaColor = overdue ? planner.overdue : colors.textSoft;
  const creator = createdByOther(task, uid) ? t('parentTaskFrom', { who: members[task.createdBy]?.displayName ?? '' }) : null;
  const parts: React.ReactNode[] = [];
  if (task.dueAt) {
    const when = showDay || overdue ? `${dayText(israelDate(task.dueAt), today)} ${israelTime(task.dueAt)}` : israelTime(task.dueAt);
    parts.push(
      <Txt key="due" size={13} weight={overdue ? 'medium' : 'regular'} color={metaColor}>
        {overdue ? `${when} · ${t('parentTaskOverdue')}` : when}
      </Txt>,
    );
    if (!overdue && task.reminderMinutes !== null) {
      parts.push(
        <View key="bell" style={styles.metaItem}>
          <Icon name="bell" size={13} color={planner.icon} />
          <Txt size={13} color={planner.icon}>{t(REMINDER_META[task.reminderMinutes])}</Txt>
        </View>,
      );
    }
  }
  if (creator) parts.push(<Txt key="by" size={13} color={planner.creator}>{creator}</Txt>);
  if (task.pending) parts.push(<Txt key="sync" size={13} color={colors.textSoft}>{t('pendingSync')}</Txt>);

  return (
    <View style={[styles.row, !last && styles.rowLine, overdue && styles.rowLineOverdue]}>
      <Pressable
        onPress={toggle ? onToggle : undefined}
        disabled={!toggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: false, disabled: !toggle }}
        accessibilityLabel={`${t('parentTaskMarkDone')}: ${task.title}`}
        hitSlop={10}
        style={({ pressed }) => [styles.check, overdue && { borderColor: planner.overdue }, pressed && { opacity: 0.6 }]}
      />
      <Pressable onPress={onOpen ?? undefined} disabled={!onOpen} style={styles.rowBody} accessibilityRole={onOpen ? 'button' : undefined} accessibilityLabel={onOpen ? task.title : undefined}>
        <Txt size={16}>{task.title}</Txt>
        {task.description ? (
          <Txt size={14} color={colors.textSoft} numberOfLines={2}>{task.description}</Txt>
        ) : null}
        {parts.length > 0 ? (
          <View style={styles.meta}>
            {parts.map((p, i) => (
              <Fragment key={i}>
                {i > 0 ? <Txt size={13} color={metaColor}>·</Txt> : null}
                {p}
              </Fragment>
            ))}
          </View>
        ) : null}
      </Pressable>
      {manage && onOpen && showMore ? (
        <Pressable onPress={onOpen} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('parentTaskEdit')} style={styles.more}>
          <Icon name="more" size={20} color={colors.textSoft} />
        </Pressable>
      ) : null}
    </View>
  );
}

function DoneRow({ task, uid, superAdmin, members, now, last, onReopen }: { task: ParentTask; uid: string; superAdmin: boolean; members: Record<string, Member>; now: Date; last: boolean; onReopen: () => void }) {
  const name = task.doneBy ? members[task.doneBy]?.displayName ?? '' : '';
  return (
    <View style={[styles.row, !last && styles.rowLine]}>
      <View style={[styles.check, styles.checkOn]}>
        <Icon name="check" size={14} color="#FFFFFF" />
      </View>
      <View style={styles.rowBody}>
        <Txt style={styles.struck} color={colors.textSoft}>{task.title}</Txt>
        <Txt size={13} color={colors.textSoft}>
          {t('parentTaskDoneBy', { who: name, when: task.doneAt ? dayAndTime(israelDate(task.doneAt), task.doneAt, now) : t('justNow') })}
        </Txt>
      </View>
      {canToggleParentTask(task, uid, superAdmin) ? (
        <Pressable onPress={onReopen} hitSlop={12} accessibilityRole="button" style={styles.reopen}>
          <Txt size={14} weight="medium" color={planner.accent}>{t('parentTaskReopen')}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------- Home: a short card per list ----------

const HOME_ROWS = 3;

/**
 * Home screen (D98): one white card per list — "המשימות שלי", and for Mom also "המשימות של אבא" —
 * with the next few open tasks (overdue first) and a link to the whole planner.
 */
export function ParentTasksCard({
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
  now?: Date;
}) {
  const now = useNow(fixedNow);
  const { open } = groupParentTasks(useParentTasks(familyId, assigneeUid).data);
  const [sheet, setSheet] = useState<SheetState>(null);
  const overdueCount = open.filter((task) => isOverdue(task, now)).length;
  const shown = open.slice(0, HOME_ROWS);
  const more = open.length - shown.length;
  const mine = assigneeUid === uid;
  const name = members[assigneeUid]?.displayName ?? '';
  const link = mine ? t('plannerOpen') : t('plannerOpenOf', { name });

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Txt weight="bold" size={17} style={{ flex: 1 }}>{heading}</Txt>
        <Txt size={13.5} color={colors.textSoft}>
          {open.length === 0 ? t('parentTasksNoneOpen') : t('parentTasksOpenCount', { count: open.length })}
          {overdueCount > 0 ? <Txt size={13.5} color={planner.overdue}>{` · ${t('parentTasksOverdueCount', { count: overdueCount })}`}</Txt> : null}
        </Txt>
      </View>
      {shown.map((task, i) => (
        <ParentTaskRow
          key={task.id}
          task={task}
          now={now}
          uid={uid}
          superAdmin={superAdmin}
          members={members}
          showDay
          showMore={false}
          last={i === shown.length - 1}
          onToggle={() => setParentTaskDone(familyId, task.id, uid, true)}
          onOpen={sheetFor(task, uid, superAdmin) ? () => setSheet(sheetFor(task, uid, superAdmin)) : null}
        />
      ))}
      <Pressable
        onPress={() => router.push({ pathname: '/parent/planner', params: { who: assigneeUid } })}
        accessibilityRole="link"
        style={({ pressed }) => [styles.cardLink, pressed && { opacity: 0.6 }]}
      >
        <Txt size={14} weight="medium" color={planner.accent}>{more > 0 ? `${t('plannerMore', { count: more })} · ${link}` : link}</Txt>
        <Icon name="chevronEnd" size={16} color={planner.accent} />
      </Pressable>
      <TaskSheets state={sheet} onClose={() => setSheet(null)} familyId={familyId} uid={uid} superAdmin={superAdmin} members={members} now={now} />
    </View>
  );
}

// ---------- The planner ----------

type Filter = 'all' | 'mine' | 'fromOthers' | string;

/**
 * The planner (D98), the same for both parents: open tasks grouped by date — overdue (soft red),
 * today, tomorrow, later, without a date — each group in one rounded card; completed ones collapsed
 * at the bottom; "+ משימה" always at hand.
 *
 * Dad: his tasks, all / the ones he made / the ones from Mom. Mom (Super Admin): her own list, or
 * each other parent's list, where she can add, edit and delete everything as before.
 */
export function ParentPlanner({
  familyId,
  uid,
  superAdmin,
  members,
  initialWho,
  now: fixedNow,
}: {
  familyId: string;
  uid: string;
  superAdmin: boolean;
  members: Record<string, Member>;
  /** the list to open on: a parent's uid (Mom only) */
  initialWho?: string;
  now?: Date;
}) {
  const now = useNow(fixedNow);
  const others = superAdmin ? Object.values(members).filter((m) => m.role === 'parent' && m.uid !== uid) : [];
  const [filter, setFilter] = useState<Filter>(superAdmin ? (initialWho && initialWho !== uid ? initialWho : 'mine') : 'all');
  const assigneeUid = superAdmin && filter !== 'mine' ? filter : uid;
  // Two live lists at most: the viewer's own, and (Mom) the other parent's she is looking at or will
  // switch to, so both tab counts are right. Dad's filters all come from his own list.
  const mineList = useParentTasks(familyId, uid).data;
  const otherUid = superAdmin ? (filter !== 'mine' ? filter : others[0]?.uid ?? null) : null;
  const otherList = useParentTasks(familyId, otherUid).data;
  const all = assigneeUid === uid ? mineList : otherList;
  const [sheet, setSheet] = useState<SheetState>(null);
  const [showDone, setShowDone] = useState(false);

  const visible = superAdmin
    ? all
    : all.filter((task) => (filter === 'mine' ? !createdByOther(task, uid) : filter === 'fromOthers' ? createdByOther(task, uid) : true));
  const { sections, done } = plannerSections(visible, now);
  const openCount = (list: ParentTask[]) => groupParentTasks(list).open.length;
  const fromName = Object.values(members).find((m) => m.superAdmin && m.uid !== uid)?.displayName ?? '';

  const tabs: { key: Filter; label: string }[] = superAdmin
    ? [
        { key: 'mine', label: t('plannerFilterCount', { label: t('plannerMine'), count: openCount(mineList) }) },
        ...others.map((o) => ({
          key: o.uid,
          label: o.uid === otherUid ? t('plannerFilterCount', { label: t('plannerOf', { name: o.displayName }), count: openCount(otherList) }) : t('plannerOf', { name: o.displayName }),
        })),
      ]
    : [
        { key: 'all', label: t('plannerFilterCount', { label: t('plannerAll'), count: openCount(all) }) },
        { key: 'mine', label: t('plannerFilterCount', { label: t('plannerMine'), count: openCount(all.filter((x) => !createdByOther(x, uid))) }) },
        { key: 'fromOthers', label: t('plannerFilterCount', { label: t('parentTaskFrom', { who: fromName }), count: openCount(all.filter((x) => createdByOther(x, uid))) }) },
      ];
  // Mom adds to the list she is looking at; Dad always to his own.
  const addFor = superAdmin ? assigneeUid : uid;
  const empty = PLANNER_SECTIONS.every((s) => sections[s].length === 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.plannerContent}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10} style={styles.back}>
            <Icon name="chevronStart" size={18} color={colors.textSoft} />
            <Txt size={15} color={colors.textSoft}>{t('back')}</Txt>
          </Pressable>
        </View>
        <Txt weight="bold" size={28} style={{ lineHeight: 36 }}>{superAdmin ? t('plannerTitle') : t('plannerTitleMine')}</Txt>
        {tabs.length > 1 ? <Tabs tabs={tabs} value={filter} onChange={setFilter} accent={planner.accentSoft} textColor={planner.accentText} /> : null}

        {empty ? <Txt color={colors.textSoft} style={styles.empty}>{t('plannerEmpty')}</Txt> : null}
        {PLANNER_SECTIONS.map((key) =>
          sections[key].length === 0 ? null : (
            <View key={key}>
              <Txt weight="bold" size={14} color={key === 'overdue' ? planner.overdue : colors.textSoft} style={styles.sectionTitle}>
                {t(SECTION_TITLE[key])}
              </Txt>
              <View style={[styles.group, key === 'overdue' && styles.groupOverdue]}>
                {sections[key].map((task, i) => (
                  <ParentTaskRow
                    key={task.id}
                    task={task}
                    now={now}
                    uid={uid}
                    superAdmin={superAdmin}
                    members={members}
                    showDay={key === 'later' || key === 'overdue'}
                    last={i === sections[key].length - 1}
                    onToggle={() => setParentTaskDone(familyId, task.id, uid, true)}
                    onOpen={sheetFor(task, uid, superAdmin) ? () => setSheet(sheetFor(task, uid, superAdmin)) : null}
                  />
                ))}
              </View>
            </View>
          ),
        )}

        {done.length > 0 ? (
          <View style={[styles.group, styles.doneGroup]}>
            <Pressable
              onPress={() => setShowDone((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showDone }}
              style={styles.doneHead}
            >
              <Txt weight="medium" color={colors.textSoft} style={{ flex: 1 }}>{t('parentTasksDoneHistory', { count: done.length })}</Txt>
              <Icon name={showDone ? 'chevronUp' : 'chevronDown'} size={18} color={colors.textSoft} />
            </Pressable>
            {showDone
              ? done.map((task, i) => (
                  <DoneRow
                    key={task.id}
                    task={task}
                    uid={uid}
                    superAdmin={superAdmin}
                    members={members}
                    now={now}
                    last={i === done.length - 1}
                    onReopen={() => setParentTaskDone(familyId, task.id, uid, false)}
                  />
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      <Pressable
        onPress={() => setSheet({ mode: 'new', assigneeUid: addFor })}
        accessibilityRole="button"
        accessibilityLabel={t('parentTaskAdd')}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
      >
        <Txt weight="bold" size={17} color="#FFFFFF">{t('parentTaskAdd')}</Txt>
      </Pressable>

      <TaskSheets state={sheet} onClose={() => setSheet(null)} familyId={familyId} uid={uid} superAdmin={superAdmin} members={members} now={now} />
    </View>
  );
}

// ---------- Editor ----------

/** Add or edit a parent task: title (required), optional description, optional date and time, reminder. */
export function ParentTaskSheet(props: {
  visible: boolean;
  task: ParentTask | null;
  assigneeName: string;
  forSelf: boolean;
  canDelete: boolean;
  now: Date;
  onSave: (fields: ParentTaskFields) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {props.visible ? <EditorBody {...props} /> : null}
    </Modal>
  );
}

/** The reminder chips: none, at the time, 10, 30, 60 minutes, a day before (D98). */
function ReminderChips({ value, onChange }: { value: ReminderMinutes | null; onChange: (v: ReminderMinutes | null) => void }) {
  return (
    <View style={styles.chips}>
      {REMINDER_CHOICES.map((choice) => {
        const on = choice === value;
        const key = choice === null ? 'none' : String(choice);
        return (
          <Pressable
            key={key}
            onPress={() => onChange(choice)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Txt size={13.5} weight={on ? 'medium' : 'regular'} color={on ? planner.accentText : colors.text} numberOfLines={1}>
              {t(REMINDER_CHIP[key])}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "ביום ד׳ 06.01 ב-09:00" for the moment the reminder goes out. */
function reminderWhen(at: Date): string {
  const date = israelDate(at);
  return t('reminderWhenAt', { weekday: WEEKDAY_SHORT[weekdayOf(date)], date: shortDate(date), time: israelTime(at) });
}

const QUICK_DATES = 3;

function EditorBody({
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
  onSave: (fields: ParentTaskFields) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const sheet = useSheetInsets();
  const today = israelDate(now);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [withDue, setWithDue] = useState<'no' | 'yes'>(task?.dueAt ? 'yes' : 'no');
  const [date, setDate] = useState(task?.dueAt ? israelDate(task.dueAt) : today);
  const [time, setTime] = useState(task?.dueAt ? israelTime(task.dueAt) : '');
  const [reminder, setReminder] = useState<ReminderMinutes | null>(task ? task.reminderMinutes : DEFAULT_REMINDER);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quick = Array.from({ length: QUICK_DATES }, (_, i) => addDays(today, i));
  const dates = quick.includes(date) ? quick : [...quick, date]; // a chosen or overdue date keeps its chip
  const parsed = withDue === 'yes' ? parseParentTaskInput('x', { date, time }) : null;
  const dueAt = parsed?.ok ? parsed.dueAt : null;

  let note: string;
  if (reminder === null) note = t('reminderWhenNone');
  else if (!dueAt) note = t('reminderWhenNeedsTime');
  else {
    const at = new Date(dueAt.getTime() - reminder * 60_000);
    const when = at.getTime() <= now.getTime() ? t('reminderPast') : null;
    note = when ?? (forSelf ? t('reminderWhenMine', { when: reminderWhen(at) }) : t('reminderWhenFor', { name: assigneeName, when: reminderWhen(at) }));
  }

  function save() {
    const result = parseParentTaskInput(title, { date: withDue === 'yes' ? date : null, time });
    if (!result.ok) {
      setError(t(result.error === 'titleRequired' ? 'taskTitleRequired' : result.error === 'timeRequired' ? 'parentTaskTimeRequired' : 'invalidTime'));
      return;
    }
    // Without a date there is nothing to remind; keep the choice for when a date is added later.
    onSave({ title, description, dueAt: result.dueAt, reminderMinutes: reminder });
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
      <KeyboardAvoidingView behavior="padding" style={[styles.wrap, { paddingTop: sheet.top }]}>
        <ScrollView style={styles.sheet} contentContainerStyle={{ gap: 10, paddingBottom: sheet.bottom }} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={22}>
            {task ? t('parentTaskEdit') : forSelf ? t('parentTaskNewMine') : t('parentTaskNewFor', { name: assigneeName })}
          </Txt>
          <Txt weight="medium" size={14}>
            {t('parentTaskTitleLabel')}
            <Txt weight="bold" color={colors.heart}> *</Txt>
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
          <Txt weight="medium" size={14}>{t('parentTaskDescriptionLabel')}</Txt>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={t('parentTaskDescriptionPlaceholder')}
            placeholderTextColor={colors.textSoft}
            maxLength={500}
            multiline
            accessibilityLabel={t('parentTaskDescriptionLabel')}
            style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
          />
          <Txt weight="medium" size={14}>{t('oneTimeWhen')}?</Txt>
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
            accent={planner.accentSoft}
          />
          {withDue === 'yes' ? (
            <>
              <View style={styles.dates}>
                {dates.map((d) => (
                  <Pressable
                    key={d}
                    onPress={() => setDate(d)}
                    style={[styles.dateChip, d === date && styles.chipOn]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: d === date }}
                    accessibilityLabel={`${d === today ? t('today') : d === addDays(today, 1) ? t('tomorrow') : WEEKDAY_LONG[weekdayOf(d)]} ${shortDate(d)}`}
                  >
                    <Txt size={13} color={colors.textSoft}>{d === today ? t('today') : d === addDays(today, 1) ? t('tomorrow') : WEEKDAY_SHORT[weekdayOf(d)]}</Txt>
                    <Txt size={14} weight="bold">{shortDate(d)}</Txt>
                  </Pressable>
                ))}
                <Pressable onPress={() => setPicking(true)} style={styles.dateChip} accessibilityRole="button" accessibilityLabel={t('datePickTitle')}>
                  <Icon name="calendar" size={17} color={colors.textSoft} />
                  <Txt size={14} weight="bold">{t('dateOther')}</Txt>
                </Pressable>
              </View>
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
              <Txt weight="medium" size={14}>{t('reminderLabel')}</Txt>
              <ReminderChips value={reminder} onChange={setReminder} />
              <View style={styles.note}>
                <Icon name="bell" size={15} color={planner.icon} />
                <Txt size={13} color={colors.textSoft} style={{ flex: 1 }}>{note}</Txt>
              </View>
            </>
          ) : (
            <Txt size={13} color={colors.textSoft}>{t('parentTaskNoDueInfo')}</Txt>
          )}
          {error ? <Txt color={planner.overdue}>{error}</Txt> : null}
          <View style={styles.buttons}>
            <Button label={t('save')} color={planner.accent} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.neutralSoft} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
          {canDelete ? (
            <Pressable onPress={confirmDelete} hitSlop={12} style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }} accessibilityRole="button">
              <Txt weight="medium" color={planner.overdue}>{t('parentTaskDelete')}</Txt>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <MonthPicker
        visible={picking}
        value={date}
        min={date < today ? date : today}
        onPick={(d) => {
          setDate(d);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

// ---------- A task from Mom, opened by Dad ----------

/**
 * Dad opens a task Mom gave him (D98): he reads it, marks it done, and chooses his own reminder —
 * saved at once; only Mom can change or delete the task itself.
 */
function AssignedTaskSheet({
  task,
  creatorName,
  canToggle,
  now,
  onReminder,
  onDone,
  onClose,
}: {
  task: ParentTask | null;
  creatorName: string;
  canToggle: boolean;
  now: Date;
  onReminder: (minutes: ReminderMinutes | null) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const sheet = useSheetInsets(0);
  const [reminder, setReminder] = useState<ReminderMinutes | null>(task?.reminderMinutes ?? DEFAULT_REMINDER);
  const [shownId, setShownId] = useState<string | null>(null);
  if (task && task.id !== shownId) {
    setShownId(task.id);
    setReminder(task.reminderMinutes);
  }
  const today = israelDate(now);
  const due = task?.dueAt ? `${dayText(israelDate(task.dueAt), today)}, ${shortDate(israelDate(task.dueAt))} · ${israelTime(task.dueAt)}` : null;
  return (
    <Modal visible={task !== null} transparent animationType="slide" onRequestClose={onClose}>
      {task ? (
        <>
          <Pressable style={styles.backdrop} onPress={onClose} />
          <View style={[styles.wrap, { paddingTop: sheet.top }]} pointerEvents="box-none">
            <ScrollView style={styles.sheet} contentContainerStyle={{ gap: 10, paddingBottom: sheet.bottom }}>
              <Txt weight="bold" size={22}>{task.title}</Txt>
              {due ? <Txt size={17}>{due}</Txt> : null}
              <Txt size={14} color={colors.textSoft}>
                {t('parentTaskFromOn', { who: creatorName, date: task.createdAt ? shortDate(israelDate(task.createdAt)) : '' })}
              </Txt>
              {task.description ? <Txt size={15} color={colors.textSoft}>{task.description}</Txt> : null}
              <View style={styles.lock}>
                <Icon name="lock" size={16} color="#7A2448" />
                <Txt size={13.5} color="#7A2448" style={{ flex: 1 }}>{t('parentTaskLocked', { name: creatorName })}</Txt>
              </View>
              <Txt weight="medium" size={14}>{t('reminderMine')}</Txt>
              {task.dueAt ? (
                <ReminderChips
                  value={reminder}
                  onChange={(v) => {
                    setReminder(v);
                    onReminder(v);
                  }}
                />
              ) : (
                <Txt size={13} color={colors.textSoft}>{t('reminderNoDate')}</Txt>
              )}
              <View style={[styles.buttons, { marginTop: 8 }]}>
                {canToggle ? <Button label={t('parentTaskDoneButton')} color={planner.accent} onPress={onDone} style={{ flex: 1 }} /> : null}
                <Button label={t('close')} color={colors.neutralSoft} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </View>
        </>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 14, ...shadow },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  cardLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowLineOverdue: { borderBottomColor: '#F3D9DB' },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 5 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: planner.ring, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.success, borderColor: colors.success },
  struck: { textDecorationLine: 'line-through' },
  more: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  reopen: { minHeight: 44, justifyContent: 'center' },
  plannerContent: { padding: 16, paddingBottom: 120, gap: 8 },
  headerRow: { flexDirection: 'row' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  empty: { textAlign: 'center', marginTop: 24 },
  sectionTitle: { marginTop: 10, marginBottom: 6, marginHorizontal: 8 },
  group: { backgroundColor: colors.card, borderRadius: 24, paddingHorizontal: 14, ...shadow },
  groupOverdue: { backgroundColor: planner.overdueSoft, borderWidth: 1.5, borderColor: planner.overdueLine, shadowOpacity: 0, elevation: 0 },
  doneGroup: { marginTop: 16 },
  doneHead: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  fab: {
    position: 'absolute',
    bottom: 24,
    end: 20,
    backgroundColor: planner.accent,
    borderRadius: radius.pill,
    paddingVertical: 15,
    paddingHorizontal: 22,
    shadowColor: '#3F5F86',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexGrow: 0, maxHeight: '92%', backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20 },
  input: { borderRadius: 16, backgroundColor: colors.background, padding: 14, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  dates: { flexDirection: 'row', gap: 7 },
  dateChip: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 14, backgroundColor: colors.background, minHeight: 56 },
  chips: { flexDirection: 'row', gap: 5 },
  chip: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.background },
  chipOn: { backgroundColor: planner.accentSoft, borderWidth: 1.5, borderColor: planner.accent },
  note: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  lock: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FCEEF3', borderRadius: 16, padding: 12 },
  buttons: { flexDirection: 'row', gap: 12 },
});
