import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { addDays, computePayout, lastFridayOnOrBefore, periodForFriday, weekdayOf } from '@shared/week';
import { t, WEEKDAY_LONG, WEEKDAY_SHORT } from '@/i18n';
import {
  completeConsequence,
  requestPayout,
  scheduleConsequence,
  useDoneRange,
  useExcusedRange,
  useOpenConsequences,
  usePayouts,
  useSummary,
  useTasks,
  useWeeklyMaxAgorot,
  type Child,
  type Consequence,
} from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { formatIls } from '@/lib/money';
import { colors, radius } from '@/theme';
import { Coin, SadFace } from './Art';
import { Button, Card, Txt } from './Ui';

const dayText = (date: string) => t('dayLabel', { weekday: WEEKDAY_LONG[weekdayOf(date)], date: shortDate(date) });

// ---------- Tablet-free day consequences (parents only) ----------

export function ConsequenceBanner({ familyId, uid, kids }: { familyId: string; uid: string; kids: Child[] }) {
  const open = useOpenConsequences(familyId).data;
  if (open.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      {open.map((c) => (
        <ConsequenceCard key={c.id} familyId={familyId} uid={uid} consequence={c} name={kids.find((ch) => ch.id === c.childId)?.name ?? ''} />
      ))}
    </View>
  );
}

function ConsequenceCard({ familyId, uid, consequence, name }: { familyId: string; uid: string; consequence: Consequence; name: string }) {
  const today = israelDate();
  const [choosing, setChoosing] = useState(consequence.status === 'due');
  const scheduled = consequence.status === 'scheduled' && consequence.scheduledDate;
  const canComplete = scheduled && consequence.scheduledDate! <= today;

  function complete() {
    Alert.alert(t('confirmCompleteTitle'), dayText(consequence.scheduledDate!), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('markCompleted'), onPress: () => completeConsequence(familyId, consequence.id, uid) },
    ]);
  }

  return (
    <Card style={styles.consequence}>
      <View style={styles.row}>
        <SadFace size={30} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt weight="bold" size={16}>
            {scheduled ? t('consequenceScheduled', { name, day: dayText(consequence.scheduledDate!) }) : t('consequenceDue', { name })}
          </Txt>
          <Txt size={13} color={colors.textSoft}>{t('consequenceRule')}</Txt>
        </View>
      </View>

      {choosing || !scheduled ? (
        <View style={{ gap: 6 }}>
          <Txt weight="medium" size={14}>{t('chooseDay')}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((date) => (
              <Pressable
                key={date}
                onPress={() => {
                  scheduleConsequence(familyId, consequence.id, date, uid);
                  setChoosing(false);
                }}
                style={({ pressed }) => [styles.chip, consequence.scheduledDate === date && styles.chipActive, pressed && { opacity: 0.7 }]}
              >
                <Txt weight="bold" size={14}>{WEEKDAY_SHORT[weekdayOf(date)]}</Txt>
                <Txt size={12} color={colors.textSoft}>{shortDate(date)}</Txt>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.row}>
          <Pressable onPress={() => setChoosing(true)} hitSlop={8}>
            <Txt weight="medium" color={colors.sad}>{t('changeDay')}</Txt>
          </Pressable>
          <View style={{ flex: 1 }} />
          {canComplete ? <Button label={t('markCompleted')} color={colors.sad} onPress={complete} style={styles.smallButton} /> : null}
        </View>
      )}
    </Card>
  );
}

// ---------- Friday weekly pay ----------

/** Unpaid Fridays (oldest first) for one child, with a preview of what the server will pay. */
export function PayoutBanner({ familyId, uid, child }: { familyId: string; uid: string; child: Child }) {
  const today = israelDate();
  const lastFriday = lastFridayOnOrBefore(today);
  const fridays = [addDays(lastFriday, -14), addDays(lastFriday, -7), lastFriday];
  const rangeStart = periodForFriday(fridays[0]).start;
  const rangeEnd = addDays(lastFriday, -1);

  const summary = useSummary(familyId, child.id);
  const tasks = useTasks(familyId, child.id);
  const done = useDoneRange(familyId, child.id, rangeStart, rangeEnd);
  const excused = useExcusedRange(familyId, child.id, rangeStart, rangeEnd);
  const payouts = usePayouts(familyId, child.id);
  const maxAgorot = useWeeklyMaxAgorot(familyId);
  if (summary.loading || tasks.loading || done.loading || excused.loading || payouts.loading) return null;

  const rows = fridays
    .map((friday) => {
      const period = periodForFriday(friday);
      const request = payouts.data.find((p) => p.periodId === friday);
      const preview = computePayout({ tasks: tasks.data, done: done.data, excused: excused.data, ...period, maxAgorot });
      return { friday, period, request, preview };
    })
    .filter((r) => r.period.end > summary.data.paidThrough && r.request?.status !== 'paid' && r.preview.scheduled > 0);
  if (rows.length === 0) return null;

  function confirm(friday: string, period: { start: string; end: string }, preview: { amountAgorot: number; completed: number; expected: number }) {
    const params = {
      name: child.name,
      amount: formatIls(preview.amountAgorot),
      start: shortDate(period.start),
      end: shortDate(period.end),
      completed: preview.completed,
      expected: preview.expected,
    };
    Alert.alert(
      t('confirmPayoutTitle'),
      preview.expected === 0 ? t('confirmPayoutBodyExcused', params) : t('confirmPayoutBody', params),
      [
        { text: t('cancel'), style: 'cancel' },
        { text: t('confirmPayout'), onPress: () => requestPayout(familyId, child.id, friday, uid) },
      ],
    );
  }

  return (
    <Card style={styles.payout}>
      <View style={styles.row}>
        <Coin size={34} />
        <Txt weight="bold" size={16}>{t('payoutsTitle')}</Txt>
      </View>
      {rows.map(({ friday, period, request, preview }) => (
        <View key={friday} style={styles.payoutRow}>
          <View style={{ flex: 1 }}>
            <Txt weight="medium">
              {preview.expected === 0
                ? t('payoutAllExcused', { name: child.name, amount: formatIls(preview.amountAgorot) })
                : t('payoutLine', { name: child.name, completed: preview.completed, expected: preview.expected, amount: formatIls(preview.amountAgorot) })}
            </Txt>
            <Txt size={13} color={colors.textSoft}>{t('payoutPeriod', { start: shortDate(period.start), end: shortDate(period.end) })}</Txt>
          </View>
          {request ? (
            <Txt size={13} color={colors.textSoft}>{t('payoutProcessing')}</Txt>
          ) : (
            <Button label={t('confirmPayout')} color={colors.success} onPress={() => confirm(friday, period, preview)} style={styles.smallButton} />
          )}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  consequence: { gap: 12, backgroundColor: colors.sadSoft, borderRadius: radius.md },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.card, minWidth: 56 },
  chipActive: { borderWidth: 2, borderColor: colors.sad },
  smallButton: { minHeight: 42, paddingHorizontal: 16 },
  payout: { gap: 10, backgroundColor: '#FFF8E1', borderRadius: radius.md },
  payoutRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
