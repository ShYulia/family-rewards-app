import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Butterfly, Coin, Flower, Heart } from '@/components/Art';
import { BehaviorPanel } from '@/components/Behavior';
import { Celebration } from '@/components/garden/Celebration';
import { GardenScene } from '@/components/garden/GardenScene';
import { MoneyPanel } from '@/components/MoneyPanel';
import { Tabs } from '@/components/Tabs';
import { TaskList } from '@/components/TaskList';
import { Card, Loading, Message, Screen, Txt } from '@/components/Ui';
import { WeekView } from '@/components/WeekView';
import { formatIls } from '@/lib/money';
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
  useOneTimeTasks,
  useTasks,
  useDayPlans,
  useWeekEarnings,
  type FamilyChoice,
} from '@/lib/data';
import { shortDate } from '@/lib/dates';
import { dayAndTime } from '@/lib/format';
import { earnedFlowers, gardenKindFor } from '@/lib/garden';
import { unregisterThisDevice } from '@/lib/push';
import { cancelTidyReminders, REMINDER_DAYS_AHEAD, scheduleReminderPlan } from '@/lib/reminders';
import { addDays, oneTimeForDay, planReminders } from '@shared/week';
import { signOutEverywhere, useSession } from '@/lib/session';
import { useGardenBlooms } from '@/lib/useGardenBlooms';
import { useToday } from '@/lib/useToday';
import { gardenThemes } from '@/theme';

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
  const [gardenWidth, setGardenWidth] = useState(0);

  const child = useChild(familyId, id);
  const summary = useSummary(familyId, id);
  const threshold = useHeartThreshold(familyId);
  const members = useMembers(familyId);
  const hearts = useEvents(familyId, id, 'heart', 30);
  const choices = useFamilyChoices(familyId, id);
  const celebration = useCelebration(id, choices.data, !choices.loading);
  const [section, setSection] = useState<'home' | 'week' | 'money' | 'hearts'>('home');
  const today = useToday();
  const tasks = useTasks(familyId, id);
  const doneToday = useDoneRange(familyId, id, today, today).data;
  const excusedToday = useExcusedRange(familyId, id, today, today).data;
  // Her one-time tasks for today, including open ones carried forward (D94). Their reminders come
  // from the server as push notifications (D95), not from the local plan below.
  const oneTimeToday = oneTimeForDay(useOneTimeTasks(familyId, id).data, today, today);
  const progress = summary.data.heartProgress;
  const earnings = useWeekEarnings(familyId, id, summary.data.paidThrough);
  // Today's fixed division of the money (D99), so each chore shows exactly what it credits.
  const todayPlan = useDayPlans(familyId, id, today, today).data.get(today) ?? null;
  // Only hearts that arrived since this tablet last showed the garden play their bloom.
  const bloomFrom = useGardenBlooms(id, progress, !summary.loading);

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
  const kind = gardenKindFor(id, child.data.order);
  const theme = gardenThemes[kind];
  const toGo = Math.max(0, threshold - progress);
  const visibleHearts = hearts.data.filter((h) => !h.removed);
  const openChoices = choices.data.filter((c) => c.status !== 'done');
  const latestHeart = visibleHearts[0];

  function askSignOut() {
    Alert.alert(t('signOut'), t('signOutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('signOut'),
        style: 'destructive',
        onPress: async () => {
          await cancelTidyReminders().catch(() => {});
          await unregisterThisDevice().catch(() => {});
          await signOutEverywhere();
        },
      },
    ]);
  }

  const garden =
    gardenWidth > 0 && bloomFrom !== null ? (
      <GardenScene
        kind={kind}
        heartProgress={progress}
        bloomFrom={bloomFrom}
        width={gardenWidth}
        sign={{
          count: t('heartsProgress', { count: progress, total: threshold }),
          toGo: toGo === 0 ? t('gardenFull') : toGo === 1 ? t('oneFlowerToGo') : t('flowersToGo', { n: toGo }),
        }}
        note={
          latestHeart
            ? { title: t('newHeartFrom', { who: members[latestHeart.createdBy]?.displayName ?? '' }), text: latestHeart.note || undefined }
            : null
        }
        accessibilityLabel={t('gardenA11y', { count: earnedFlowers(progress), total: threshold })}
      />
    ) : (
      <View style={{ height: gardenWidth / 3 }} />
    );

  const tone = { text: theme.text, soft: theme.textSoft, ring: theme.ring };

  const tasksCard = (
    <Card style={{ gap: 6, shadowColor: theme.shadow }}>
      <Txt weight="bold" size={22} color={theme.text}>{t('myTasksToday')}</Txt>
      <TaskList
        tasks={tasks.data}
        date={today}
        done={doneToday}
        excused={excusedToday.has(today)}
        editable={false}
        large
        maxAgorot={earnings.maxAgorot}
        plan={todayPlan}
        oneTime={oneTimeToday}
        tone={tone}
      />
    </Card>
  );

  // Savings and this week's earnings, in one card ("יש לך").
  const moneyCard = (
    <Card style={{ gap: 4, shadowColor: theme.shadow }}>
      <Txt size={16} color={theme.textSoft}>{t('childBalance')}</Txt>
      <View style={styles.row}>
        <Coin size={36} />
        <Txt weight="bold" size={30} color={theme.text}>{formatIls(summary.data.moneyAgorot)}</Txt>
      </View>
      <Txt size={15} color={theme.textSoft}>
        {t('childWeekEarningsTitle')}: {t('weekEarningsAmount', { amount: formatIls(earnings.result.amountAgorot), max: formatIls(earnings.maxAgorot) })}
      </Txt>
    </Card>
  );

  // This week's warnings: her own count and any tablet-free day still to come (D83).
  const behavior = (
    <BehaviorPanel
      familyId={familyId}
      childId={id}
      today={today}
      large={wide}
      textColor={theme.text}
      softColor={theme.textSoft}
      shadowColor={theme.shadow}
      linkColor={kind === 'fairy' ? theme.highlight : theme.textSoft}
    />
  );

  const choicesCard =
    openChoices.length > 0 ? (
      <Card style={{ gap: 10, backgroundColor: theme.soft, shadowColor: theme.shadow }}>
        <Txt weight="bold" size={20} color={theme.text}>{t('myChoices')}</Txt>
        {openChoices.map((c) => (
          <View key={c.id} style={styles.row}>
            <Butterfly size={36} wing={kind === 'fairy' ? '#F48FB9' : '#F08A24'} wingLow={kind === 'fairy' ? '#C9A7EB' : '#E5483A'} />
            <Txt size={17} color={theme.text} style={{ flex: 1 }}>
              {c.status === 'scheduled' && c.activity
                ? t('choiceScheduled', { activity: c.activity, date: c.scheduledFor ? shortDate(c.scheduledFor) : '' })
                : t('choiceWaiting')}
            </Txt>
          </View>
        ))}
      </Card>
    ) : null;

  // "הלבבות שלי": every heart and its note, and how many she has collected in total.
  const heartsTab = (
    <View style={{ gap: 14 }}>
      <Txt size={18} color={theme.textSoft}>{t('lifetimeChild', { count: summary.data.heartsLifetime })}</Txt>
      {visibleHearts.length === 0 ? (
        <Card style={{ shadowColor: theme.shadow }}>
          <Txt size={18} color={theme.textSoft} style={styles.center}>{t('noHeartsChild')}</Txt>
        </Card>
      ) : (
        visibleHearts.map((h) => (
          <Animated.View key={h.id} entering={FadeInDown.springify().damping(15)}>
            <Card style={[styles.heartRow, { shadowColor: theme.shadow }]}>
              <Heart size={34} color={theme.heart} />
              <View style={{ flex: 1, gap: 2 }}>
                {h.note ? <Txt size={18} weight="medium" color={theme.text}>{h.note}</Txt> : null}
                <Txt size={15} color={theme.textSoft}>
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
      <Screen decor={false} background={theme.background} contentStyle={wide && styles.wideContent}>
        <Pressable onLongPress={askSignOut} delayLongPress={3000} style={styles.header} accessibilityHint={t('holdToSignOut')}>
          <Flower size={46} petal={theme.headerFlower} />
          <View style={{ flex: 1 }}>
            <Txt weight="bold" size={wide ? 34 : 28} color={theme.text}>{t('childHello', { name })}</Txt>
            <Txt size={18} color={theme.textSoft}>{t(kind === 'fairy' ? 'fairySubtitle' : 'sunnySubtitle')}</Txt>
          </View>
        </Pressable>

        <Tabs
          large
          accent={theme.tab}
          textColor={theme.text}
          tabs={[
            { key: 'home', label: t('childTabHome') },
            { key: 'week', label: t('childTabWeek') },
            { key: 'money', label: t('childTabMoney') },
            { key: 'hearts', label: t('childTabHearts') },
          ]}
          value={section}
          onChange={setSection}
        />

        {section === 'week' ? <WeekView familyId={familyId} childId={id} parent={false} members={members} large={wide} /> : null}
        {section === 'money' ? <MoneyPanel familyId={familyId} childId={id} childName={name} parent={false} large={wide} /> : null}

        {section === 'hearts' ? heartsTab : null}

        {section !== 'home' ? null : (
          <>
            {/* The garden: full width, the heart of her screen. */}
            <View onLayout={(e) => setGardenWidth(Math.floor(e.nativeEvent.layout.width))}>{garden}</View>
            {choicesCard}
            {wide ? (
              <View style={styles.columns}>
                <View style={{ flex: 1 }}>{tasksCard}</View>
                <View style={{ width: 340, gap: 16 }}>
                  {moneyCard}
                  {behavior}
                </View>
              </View>
            ) : (
              <>
                {tasksCard}
                {moneyCard}
                {behavior}
              </>
            )}
          </>
        )}
      </Screen>
      <Celebration visible={celebration.show} kind={kind} name={name} total={threshold} onClose={celebration.dismiss} />
    </>
  );
}

const styles = StyleSheet.create({
  wideContent: { paddingHorizontal: 32, paddingTop: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  columns: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heartRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
});
