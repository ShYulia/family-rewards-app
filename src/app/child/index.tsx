import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Butterfly, Flower, Heart } from '@/components/Art';
import { Celebration } from '@/components/Celebration';
import { HeartGarden } from '@/components/HeartGarden';
import { MoneyPanel } from '@/components/MoneyPanel';
import { Tabs } from '@/components/Tabs';
import { TaskList } from '@/components/TaskList';
import { Card, Loading, Message, Screen, Txt } from '@/components/Ui';
import { WeekView } from '@/components/WeekView';
import { t } from '@/i18n';
import {
  useChild,
  useDoneRange,
  useEvents,
  useExcusedRange,
  useFamilyChoices,
  useHeartThreshold,
  useMembers,
  useSummary,
  useTasks,
  type FamilyChoice,
} from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { dayAndTime } from '@/lib/format';
import { cancelTidyReminders, REMINDER_DAYS_AHEAD, scheduleReminderPlan } from '@/lib/reminders';
import { addDays, planReminders } from '@shared/week';
import { signOutEverywhere, useSession } from '@/lib/session';
import { accentFor, colors, radius } from '@/theme';

const seenKey = (childId: string) => `celebrated-choices:${childId}`;

/** Shows the celebration once per earned family choice on this tablet. */
function useCelebration(childId: string, choices: FamilyChoice[], loaded: boolean) {
  const [show, setShow] = useState(false);
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  useEffect(() => {
    if (!loaded || choices.length === 0) return;
    let cancelled = false;
    (async () => {
      let seen: string[] = [];
      try {
        seen = JSON.parse((await AsyncStorage.getItem(seenKey(childId))) ?? '[]');
      } catch {
        seen = [];
      }
      const fresh = choices.filter((c) => c.status === 'waiting' && !seen.includes(c.id)).map((c) => c.id);
      if (!cancelled && fresh.length > 0) {
        setPendingIds(fresh);
        setShow(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [childId, choices, loaded]);

  async function dismiss() {
    setShow(false);
    try {
      const seen: string[] = JSON.parse((await AsyncStorage.getItem(seenKey(childId))) ?? '[]');
      await AsyncStorage.setItem(seenKey(childId), JSON.stringify([...new Set([...seen, ...pendingIds])].slice(-200)));
    } catch {
      // Not critical: at worst the celebration shows again.
    }
  }

  return { show, dismiss };
}

export default function ChildHome() {
  const { familyId, childId } = useSession();
  const id = childId!;
  const { width } = useWindowDimensions();
  const wide = width >= 820;

  const child = useChild(familyId, id);
  const summary = useSummary(familyId, id);
  const threshold = useHeartThreshold(familyId);
  const members = useMembers(familyId);
  const hearts = useEvents(familyId, id, 'heart', 30);
  const choices = useFamilyChoices(familyId, id);
  const celebration = useCelebration(id, choices.data, !choices.loading);
  const [section, setSection] = useState<'home' | 'week' | 'money'>('home');
  const today = israelDate();
  const tasks = useTasks(familyId, id);
  const doneToday = useDoneRange(familyId, id, today, today).data;
  const excusedToday = useExcusedRange(familyId, id, today, today).data;

  // Task reminders for the next 4 weeks: Sunday–Thursday only, at each task's reminder time,
  // never on excused days. Local notifications, so they work offline; rebuilt whenever
  // tasks or excused days change while the app is open.
  const reminderEnd = addDays(today, REMINDER_DAYS_AHEAD - 1);
  const excusedAhead = useExcusedRange(familyId, id, today, reminderEnd);
  const reminderPlan = JSON.stringify(planReminders(tasks.data, excusedAhead.data, today, REMINDER_DAYS_AHEAD));
  useEffect(() => {
    if (tasks.loading || excusedAhead.loading) return;
    scheduleReminderPlan(JSON.parse(reminderPlan)).catch((err) => console.warn('reminders failed', err));
  }, [reminderPlan, tasks.loading, excusedAhead.loading]);

  if (child.loading || summary.loading) return <Loading />;
  if (!child.data) return <Message title={t('loadError')} body={child.error ?? undefined} />;

  const name = child.data.name;
  const accent = accentFor(child.data.order);
  const progress = summary.data.heartProgress;
  const toGo = Math.max(0, threshold - progress);
  const visibleHearts = hearts.data.filter((h) => !h.removed);
  const openChoices = choices.data.filter((c) => c.status !== 'done');
  const gardenSize = wide ? Math.min(64, (width / 2 - 120) / 5) : Math.min(56, (width - 110) / 5);

  function askSignOut() {
    Alert.alert(t('signOut'), t('signOutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('signOut'),
        style: 'destructive',
        onPress: async () => {
          await cancelTidyReminders().catch(() => {});
          await signOutEverywhere();
        },
      },
    ]);
  }

  const todayCard = (
    <Card style={{ gap: 10 }}>
      <Txt weight="bold" size={22}>{t('myTasksToday')}</Txt>
      <TaskList tasks={tasks.data} date={today} done={doneToday} excused={excusedToday.has(today)} editable={false} large />
    </Card>
  );

  const garden = (
    <Card style={[styles.gardenCard, { backgroundColor: accent.soft }]}>
      <HeartGarden filled={progress} total={threshold} size={gardenSize} />
      <Txt weight="bold" size={wide ? 28 : 24} style={styles.center}>
        {t('heartsProgress', { count: progress, total: threshold })}
      </Txt>
      <Txt weight="medium" size={20} color={accent.deep} style={styles.center}>
        {toGo === 1 ? t('oneHeartToGo') : t('heartsToGo', { n: toGo })}
      </Txt>
      <Txt size={16} color={colors.textSoft} style={styles.center}>
        {t('lifetimeChild', { count: summary.data.heartsLifetime })}
      </Txt>
    </Card>
  );

  const side = (
    <View style={{ gap: 16 }}>
      {openChoices.length > 0 ? (
        <Card style={{ gap: 10, backgroundColor: colors.butter }}>
          <Txt weight="bold" size={20}>{t('myChoices')}</Txt>
          {openChoices.map((c) => (
            <View key={c.id} style={styles.row}>
              <Butterfly size={36} />
              <Txt size={17} style={{ flex: 1 }}>
                {c.status === 'scheduled' && c.activity
                  ? t('choiceScheduled', { activity: c.activity, date: c.scheduledFor ? shortDate(c.scheduledFor) : '' })
                  : t('choiceWaiting')}
              </Txt>
            </View>
          ))}
        </Card>
      ) : null}

      <Txt weight="bold" size={22}>{t('recentHearts')}</Txt>
      {visibleHearts.length === 0 ? (
        <Card>
          <Txt size={18} color={colors.textSoft} style={styles.center}>{t('noHeartsChild')}</Txt>
        </Card>
      ) : (
        visibleHearts.slice(0, 12).map((h) => (
          <Animated.View key={h.id} entering={FadeInDown.springify().damping(15)}>
            <Card style={styles.heartRow}>
              <Heart size={34} />
              <View style={{ flex: 1, gap: 2 }}>
                {h.note ? <Txt size={18} weight="medium">{h.note}</Txt> : null}
                <Txt size={15} color={colors.textSoft}>
                  {t('heartFrom', { who: members[h.createdBy]?.displayName ?? '' })} · {dayAndTime(h.localDate, h.createdAt)}
                </Txt>
              </View>
            </Card>
          </Animated.View>
        ))
      )}
    </View>
  );

  return (
    <>
      <Screen contentStyle={wide && styles.wideContent}>
        <Pressable onLongPress={askSignOut} delayLongPress={3000} style={styles.header} accessibilityHint={t('holdToSignOut')}>
          <Flower size={46} petal={accent.main} />
          <View style={{ flex: 1 }}>
            <Txt weight="bold" size={wide ? 34 : 28}>{t('childHello', { name })}</Txt>
            <Txt size={18} color={colors.textSoft}>{t('childSubtitle')}</Txt>
          </View>
          <Butterfly size={56} wing={colors.rose} wingLow={colors.peach} />
        </Pressable>

        <Tabs
          large
          accent={accent.soft}
          tabs={[
            { key: 'home', label: t('childTabHome') },
            { key: 'week', label: t('childTabWeek') },
            { key: 'money', label: t('childTabMoney') },
          ]}
          value={section}
          onChange={setSection}
        />

        {section === 'week' ? <WeekView familyId={familyId} childId={id} parent={false} members={members} large={wide} /> : null}
        {section === 'money' ? <MoneyPanel familyId={familyId} childId={id} childName={name} parent={false} large={wide} /> : null}

        {section !== 'home' ? null : wide ? (
          <View style={styles.columns}>
            <View style={{ flex: 1, gap: 16 }}>
              {garden}
              {todayCard}
            </View>
            <View style={{ flex: 1 }}>{side}</View>
          </View>
        ) : (
          <>
            {garden}
            {todayCard}
            {side}
          </>
        )}
      </Screen>
      <Celebration visible={celebration.show} name={name} total={threshold} onClose={celebration.dismiss} />
    </>
  );
}

const styles = StyleSheet.create({
  wideContent: { paddingHorizontal: 32, paddingTop: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  columns: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  gardenCard: { gap: 12, alignItems: 'center', paddingVertical: 28, borderRadius: radius.lg },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heartRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
});
