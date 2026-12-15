import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { addDays, computePayout, creditedSoFar, datesBetween, doneKey, isTaskDue, isTaskWeekday, oneTimeForDay, sundayOf, weekdayOf } from '@shared/week';
import { t, WEEKDAY_LONG, WEEKDAY_SHORT } from '@/i18n';
import {
  setExcused,
  setOneTimeTaskDone,
  setTaskDone,
  useDayPlans,
  useDoneRange,
  useEventsRange,
  useExcusedRange,
  useOneTimeTasks,
  useTasks,
  useWeeklyMaxAgorot,
  type BehaviorEvent,
  type Child,
  type Member,
} from '@/lib/data';
import { israelDate, israelTime, shortDate } from '@/lib/dates';
import { formatIls } from '@/lib/money';
import { colors, radius } from '@/theme';
import { Butterfly, Flower, Heart, Sprout, WarningMark } from './Art';
import { Icon } from './KidBadge';
import { TaskList } from './TaskList';
import { ExcuseSheet } from './ExcuseSheet';
import { Card, Txt } from './Ui';

type WeekViewProps = {
  familyId: string;
  childId: string;
  parent: boolean;
  uid?: string;
  paidThrough?: string;
  members: Record<string, Member>;
  large?: boolean;
  /** parent mode: the child shown and all children, for excusing several days / both children */
  child?: Child;
  allChildren?: Child[];
  /** parent mode: the girl's own colour (selected day) */
  accent?: string;
};

/** The week tab: the calm parent version, or the child's own calendar (unchanged on the tablet). */
export function WeekView(props: WeekViewProps) {
  return props.parent ? <ParentWeek {...props} /> : <ChildWeek {...props} />;
}

/**
 * Weekly calendar (Sunday–Saturday) with week navigation and details for the selected day.
 * `parent` mode adds task toggles, excused days and warnings with their reasons; the child's calendar
 * never loads warning records (she sees only her weekly count, on the home tab).
 */
function ChildWeek({
  familyId,
  childId,
  parent,
  uid,
  paidThrough = '',
  members,
  large = false,
  child,
  allChildren = [],
}: WeekViewProps) {
  const [excuseOpen, setExcuseOpen] = useState(false);
  const today = israelDate();
  const [weekStart, setWeekStart] = useState(sundayOf(today));
  const [selected, setSelected] = useState(today);
  const end = addDays(weekStart, 6);

  const tasks = useTasks(familyId, childId).data;
  const oneTimeAll = useOneTimeTasks(familyId, childId).data;
  const maxAgorot = useWeeklyMaxAgorot(familyId);
  const done = useDoneRange(familyId, childId, weekStart, end).data;
  const excused = useExcusedRange(familyId, childId, weekStart, end).data;
  const plans = useDayPlans(familyId, childId, weekStart, end).data;
  const hearts = useEventsRange(familyId, childId, 'heart', weekStart, end).data.filter((e) => !e.removed);
  const sad = useEventsRange(familyId, childId, 'sad', weekStart, end, parent).data.filter((e) => !e.removed);
  // The day boxes count reminders that still count; the day's list also shows resolved ones.
  const sadCounting = sad.filter((e) => !e.resolved && !e.cleared);

  function goWeek(delta: number) {
    const next = addDays(weekStart, 7 * delta);
    setWeekStart(next);
    setSelected(next <= today && today <= addDays(next, 6) ? today : next);
  }

  const dayHearts = hearts.filter((h) => h.localDate === selected);
  const daySad = sad.filter((s) => s.localDate === selected);
  const locked = selected <= paidThrough;

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.nav}>
        <Pressable onPress={() => goWeek(-1)} hitSlop={10} style={styles.navButton} accessibilityRole="button">
          <Txt weight="medium" color={colors.heart}>{t('prevWeek')}</Txt>
        </Pressable>
        <Txt weight="bold" size={large ? 20 : 17}>{t('weekRange', { start: shortDate(weekStart), end: shortDate(end) })}</Txt>
        <Pressable onPress={() => goWeek(1)} hitSlop={10} style={styles.navButton} accessibilityRole="button">
          <Txt weight="medium" color={colors.heart}>{t('nextWeek')}</Txt>
        </Pressable>
      </View>

      <View style={styles.week}>
        {datesBetween(weekStart, end).map((date) => {
          const wd = weekdayOf(date);
          const due = tasks.filter((task) => isTaskDue(task, date));
          const doneCount = due.filter((task) => done.has(doneKey(date, task.id))).length;
          const heartCount = hearts.filter((h) => h.localDate === date).length;
          const sadCount = sadCounting.filter((s) => s.localDate === date).length;
          const isToday = date === today;
          const isSelected = date === selected;
          const allDone = due.length > 0 && doneCount === due.length;
          return (
            <Pressable
              key={date}
              onPress={() => setSelected(date)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${WEEKDAY_LONG[wd]} ${shortDate(date)}`}
              style={[
                styles.day,
                large && styles.dayLarge,
                wd >= 5 && styles.weekend,
                isToday && styles.today,
                isSelected && styles.selected,
              ]}
            >
              <View style={styles.dayTop}>{isToday ? <Butterfly size={large ? 22 : 16} /> : <View style={{ height: large ? 22 : 16 }} />}</View>
              <Txt weight="bold" size={large ? 17 : 13}>{WEEKDAY_SHORT[wd]}</Txt>
              <Txt size={large ? 15 : 12} color={colors.textSoft}>{date.slice(8)}</Txt>
              <View style={styles.marks}>
                {heartCount > 0 ? (
                  <View style={styles.mark}>
                    <Heart size={large ? 16 : 12} />
                    <Txt size={large ? 13 : 11} weight="bold" color={colors.heart}>{heartCount}</Txt>
                  </View>
                ) : null}
                {parent && sadCount > 0 ? (
                  <View style={styles.mark}>
                    <WarningMark size={large ? 15 : 11} />
                    <Txt size={large ? 13 : 11} weight="bold" color={colors.sad}>{sadCount}</Txt>
                  </View>
                ) : null}
              </View>
              <View style={styles.dots}>
                {wd >= 5 ? (
                  <Flower size={large ? 16 : 12} petal={colors.rose} />
                ) : excused.has(date) ? (
                  <Flower size={large ? 16 : 12} petal={colors.lavender} />
                ) : allDone ? (
                  <Flower size={large ? 18 : 14} petal={colors.mint} />
                ) : (
                  due.map((task) => (
                    <View
                      key={task.id}
                      style={[styles.dot, large && styles.dotLarge, done.has(doneKey(date, task.id)) && styles.dotDone]}
                    />
                  ))
                )}
              </View>
            </Pressable>
          );
        })}
      </View>

      <Animated.View key={selected} entering={FadeIn.duration(250)}>
        <Card style={{ gap: 14 }}>
          <Txt weight="bold" size={large ? 22 : 18}>
            {t('dayLabel', { weekday: WEEKDAY_LONG[weekdayOf(selected)], date: shortDate(selected) })}
          </Txt>

          <View style={{ gap: 8 }}>
            <Txt weight="bold" color={colors.textSoft}>{t('dayTasks')}</Txt>
            <TaskList
              tasks={tasks}
              date={selected}
              done={done}
              excused={excused.has(selected)}
              editable={parent}
              locked={locked || selected > today}
              lockNote={locked ? t('weekLocked') : undefined}
              large={large}
              maxAgorot={maxAgorot}
              plan={plans.get(selected)}
              onToggle={(task, next) => uid && setTaskDone(familyId, childId, selected, task.id, next, uid)}
              oneTime={oneTimeForDay(oneTimeAll, selected, today)}
              oneTimeLocked={selected > today}
              onToggleOneTime={(task, next) => uid && setOneTimeTaskDone(familyId, task.id, uid, next, selected)}
            />
            {parent && uid && !locked && isTaskWeekday(selected) ? (
              <View style={styles.excuseRow}>
                {tasks.some((task) => isTaskDue(task, selected)) ? (
                  <Pressable onPress={() => setExcused(familyId, childId, selected, !excused.has(selected), uid)} hitSlop={12}>
                    <Txt weight="medium" color={colors.sad}>{excused.has(selected) ? t('unexcuseDay') : t('excuseDay')}</Txt>
                  </Pressable>
                ) : null}
                {child ? (
                  <Pressable onPress={() => setExcuseOpen(true)} hitSlop={12}>
                    <Txt weight="medium" color={colors.sad}>{t('excuseRange')}</Txt>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={{ gap: 8 }}>
            <Txt weight="bold" color={colors.textSoft}>{t('dayHearts')}</Txt>
            {dayHearts.length === 0 ? (
              <Txt color={colors.textSoft}>{t('noHeartsDay')}</Txt>
            ) : (
              dayHearts.map((h) => <EventLine key={h.id} event={h} members={members} large={large} />)
            )}
          </View>

          {parent ? (
            <View style={{ gap: 8 }}>
              <Txt weight="bold" color={colors.textSoft}>{t('daySad')}</Txt>
              {daySad.length === 0 ? <Txt color={colors.textSoft}>{t('noSadDay')}</Txt> : daySad.map((s) => <EventLine key={s.id} event={s} members={members} />)}
            </View>
          ) : null}
        </Card>
      </Animated.View>

      {parent && uid && child ? (
        <ExcuseSheet
          visible={excuseOpen}
          familyId={familyId}
          uid={uid}
          child={child}
          allChildren={allChildren.length ? allChildren : [child]}
          from={selected}
          onClose={() => setExcuseOpen(false)}
        />
      ) : null}
    </View>
  );
}

/**
 * The parent's week (details screen): a quiet row of dates (the selected one in the girl's colour,
 * a small dot when something happened), the week's earnings in one line of plain text, then the
 * selected day: its tasks with their values (tick on the circle only; no daily total or bar since
 * D99), and hearts / reminders only when there are any.
 */
function ParentWeek({ familyId, childId, uid, paidThrough = '', members, child, allChildren = [], accent = colors.text }: WeekViewProps) {
  const [excuseOpen, setExcuseOpen] = useState(false);
  const today = israelDate();
  const [weekStart, setWeekStart] = useState(sundayOf(today));
  const [selected, setSelected] = useState(today);
  const end = addDays(weekStart, 6);

  const tasks = useTasks(familyId, childId).data;
  const oneTimeAll = useOneTimeTasks(familyId, childId).data;
  const maxAgorot = useWeeklyMaxAgorot(familyId);
  const done = useDoneRange(familyId, childId, weekStart, end).data;
  const excused = useExcusedRange(familyId, childId, weekStart, end).data;
  const plans = useDayPlans(familyId, childId, weekStart, end).data;
  const hearts = useEventsRange(familyId, childId, 'heart', weekStart, end).data.filter((e) => !e.removed);
  const sad = useEventsRange(familyId, childId, 'sad', weekStart, end, true).data.filter((e) => !e.removed);
  const sadCounting = sad.filter((e) => !e.resolved && !e.cleared);

  function goWeek(delta: number) {
    const next = addDays(weekStart, 7 * delta);
    setWeekStart(next);
    setSelected(next <= today && today <= addDays(next, 6) ? today : next);
  }

  const dayHearts = hearts.filter((h) => h.localDate === selected);
  const daySad = sad.filter((s) => s.localDate === selected);
  const locked = selected <= paidThrough;
  // Days still to come aren't credited yet (an excused future day counts when it arrives, D99).
  const weekEarned = creditedSoFar(computePayout({ tasks, done, excused, start: weekStart, end, maxAgorot, plans }), today);

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.pNav}>
        <Pressable onPress={() => goWeek(-1)} accessibilityRole="button" accessibilityLabel={t('prevWeek')} style={styles.pNavButton}>
          <Icon name="chevronStart" size={20} color={colors.text} />
        </Pressable>
        <Txt weight="medium" size={16}>{`\u2066${shortDate(weekStart)}–${shortDate(end)}\u2069`}</Txt>
        <Pressable onPress={() => goWeek(1)} accessibilityRole="button" accessibilityLabel={t('nextWeek')} style={styles.pNavButton}>
          <Icon name="chevronEnd" size={20} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.pWeek}>
        {datesBetween(weekStart, end).map((date) => {
          const wd = weekdayOf(date);
          const due = tasks.filter((task) => isTaskDue(task, date));
          const allDone = due.length > 0 && due.every((task) => done.has(doneKey(date, task.id)));
          const hasHeart = hearts.some((h) => h.localDate === date);
          const hasSad = sadCounting.some((s) => s.localDate === date);
          const isSelected = date === selected;
          const marks: string[] = [];
          if (allDone || excused.has(date)) marks.push(colors.done);
          if (hasHeart) marks.push(colors.heart);
          if (hasSad) marks.push(colors.link);
          return (
            <Pressable
              key={date}
              onPress={() => setSelected(date)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${WEEKDAY_LONG[wd]} ${shortDate(date)}`}
              style={styles.pDay}
            >
              <Txt size={13} color={colors.textSoft}>{WEEKDAY_SHORT[wd]}</Txt>
              <View style={[styles.pNum, isSelected && { backgroundColor: accent }, date === today && !isSelected && styles.pToday]}>
                <Txt size={15} weight={isSelected ? 'medium' : 'regular'} color={isSelected ? '#FFFFFF' : colors.text}>{String(Number(date.slice(8)))}</Txt>
              </View>
              <View style={styles.pMarks}>
                {marks.map((c, i) => (
                  <View key={i} style={[styles.pMark, { backgroundColor: c }]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>

      <Txt size={14} color={colors.textSoft}>{t('weekLine', { amount: formatIls(weekEarned), max: formatIls(maxAgorot) })}</Txt>

      <Animated.View key={selected} entering={FadeIn.duration(250)} style={{ gap: 6, marginTop: 8 }}>
        <Txt weight="medium" size={18}>{`${t('dayLabel', { weekday: WEEKDAY_LONG[weekdayOf(selected)], date: '' }).trim()}`}</Txt>
        <TaskList
          tasks={tasks}
          date={selected}
          done={done}
          excused={excused.has(selected)}
          editable
          locked={locked || selected > today}
          lockNote={locked ? t('weekLocked') : undefined}
          maxAgorot={maxAgorot}
          plan={plans.get(selected)}
          onToggle={(task, next) => uid && setTaskDone(familyId, childId, selected, task.id, next, uid)}
          oneTime={oneTimeForDay(oneTimeAll, selected, today)}
          oneTimeLocked={selected > today}
          onToggleOneTime={(task, next) => uid && setOneTimeTaskDone(familyId, task.id, uid, next, selected)}
        />

        {dayHearts.length === 0 && daySad.length === 0 ? (
          <Txt size={14} color={colors.textSoft}>{t('noEventsDay')}</Txt>
        ) : (
          <View style={{ gap: 8, marginTop: 6 }}>
            {dayHearts.map((h) => <EventLine key={h.id} event={h} members={members} />)}
            {daySad.map((s) => <EventLine key={s.id} event={s} members={members} />)}
          </View>
        )}

        {uid && !locked && isTaskWeekday(selected) ? (
          <View style={styles.excuseRow}>
            {tasks.some((task) => isTaskDue(task, selected)) ? (
              <Pressable onPress={() => setExcused(familyId, childId, selected, !excused.has(selected), uid)} hitSlop={12} accessibilityRole="button" style={styles.textAction}>
                <Txt weight="medium" color={colors.link}>{excused.has(selected) ? t('unexcuseDay') : t('excuseDay')}</Txt>
              </Pressable>
            ) : null}
            {child ? (
              <Pressable onPress={() => setExcuseOpen(true)} hitSlop={12} accessibilityRole="button" style={styles.textAction}>
                <Txt weight="medium" color={colors.link}>{t('excuseRange')}</Txt>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Animated.View>

      {uid && child ? (
        <ExcuseSheet
          visible={excuseOpen}
          familyId={familyId}
          uid={uid}
          child={child}
          allChildren={allChildren.length ? allChildren : [child]}
          from={selected}
          onClose={() => setExcuseOpen(false)}
        />
      ) : null}
    </View>
  );
}

function EventLine({ event, members, large = false }: { event: BehaviorEvent; members: Record<string, Member>; large?: boolean }) {
  return (
    <View style={styles.event}>
      {event.kind === 'heart' ? <Heart size={large ? 28 : 22} /> : event.resolved ? <Sprout size={22} /> : <WarningMark size={22} filled={!event.cleared} />}
      <View style={{ flex: 1 }}>
        {event.note ? <Txt size={large ? 18 : 15} weight="medium">{event.note}</Txt> : null}
        {event.kind === 'sad' && event.resolved ? <Txt size={13} weight="medium" color="#2F7A57">{t('reminderResolvedShort')}</Txt> : null}
        <Txt size={large ? 15 : 13} color={colors.textSoft}>
          {members[event.createdBy]?.displayName ?? ''}
          {event.createdAt ? ` · ${israelTime(event.createdAt)}` : ''}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navButton: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.heartSoft },
  week: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 2,
    minHeight: 104,
  },
  dayLarge: { minHeight: 140, paddingVertical: 10, borderRadius: radius.md },
  dayTop: { alignItems: 'center' },
  weekend: { backgroundColor: '#FFF4F7' },
  today: { borderColor: colors.rose },
  selected: { backgroundColor: colors.heartSoft, borderColor: colors.heart },
  marks: { alignItems: 'center', gap: 1, minHeight: 14 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dots: { flexDirection: 'row', gap: 3, marginTop: 'auto', minHeight: 14, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotLarge: { width: 11, height: 11, borderRadius: 6 },
  dotDone: { backgroundColor: colors.success },
  event: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  excuseRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  pNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -12 },
  pNavButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pWeek: { flexDirection: 'row' },
  pDay: { flex: 1, alignItems: 'center', gap: 4, minHeight: 72, paddingVertical: 2 },
  pNum: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  pToday: { borderWidth: 1.5, borderColor: colors.ring },
  pMarks: { flexDirection: 'row', gap: 3, height: 6 },
  pMark: { width: 6, height: 6, borderRadius: 3 },
  textAction: { minHeight: 40, justifyContent: 'center' },
});
