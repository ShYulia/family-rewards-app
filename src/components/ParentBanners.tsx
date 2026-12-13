import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { addDays, computePayout, lastFridayOnOrBefore, periodForFriday, weekdayOf, type PayoutResult } from '@shared/week';
import { dayLabel as dayText } from '@/lib/format';
import { t, WEEKDAY_SHORT } from '@/i18n';
import {
  cancelConsequence,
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
import { israelDate, israelParts, shortDate } from '@/lib/dates';
import { formatIls } from '@/lib/money';
import { colors } from '@/theme';
import { Icon } from './KidBadge';
import { Button, Txt } from './Ui';


// ---------- Tablet-free day consequences (parents only) ----------

export function ConsequenceBanner({ familyId, uid, kids }: { familyId: string; uid: string; kids: Child[] }) {
  const open = useOpenConsequences(familyId).data;
  if (open.length === 0) return null;
  return (
    <View style={{ gap: 4 }}>
      {open.map((c) => (
        <ConsequenceCard key={c.id} familyId={familyId} uid={uid} consequence={c} name={kids.find((ch) => ch.id === c.childId)?.name ?? ''} />
      ))}
    </View>
  );
}

function ConsequenceCard({ familyId, uid, consequence, name }: { familyId: string; uid: string; consequence: Consequence; name: string }) {
  const today = israelDate();
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(consequence.status === 'due');
  const scheduled = consequence.status === 'scheduled' && consequence.scheduledDate;
  const canComplete = scheduled && consequence.scheduledDate! <= today;

  function complete() {
    Alert.alert(t('confirmCompleteTitle'), dayText(consequence.scheduledDate!), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('markCompleted'), onPress: () => completeConsequence(familyId, consequence.id, uid) },
    ]);
  }

  // Resolving a reminder never cancels the day by itself (D85): parents decide here.
  function cancelDay() {
    Alert.alert(t('confirmCancelDayTitle', { name }), t('confirmCancelDayBody'), [
      { text: t('keepDay'), style: 'cancel' },
      { text: t('cancelDay'), onPress: () => cancelConsequence(familyId, consequence.id, uid) },
    ]);
  }

  return (
    <View style={styles.notice}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.noticeLine}>
        <Icon name="reminder" size={17} color={colors.link} />
        <Txt style={{ flex: 1 }}>{scheduled ? t('consequenceScheduled', { name, day: dayText(consequence.scheduledDate!) }) : t('noticeConsequenceDue', { name })}</Txt>
        <Txt weight="medium" color={colors.link}>{open ? t('noticeHide') : scheduled ? t('noticeDetails') : t('noticeChooseDay')}</Txt>
      </Pressable>

      {open ? (
        <View style={styles.noticeBody}>
          {!scheduled ? <Txt size={14} color={colors.textSoft}>{t('consequenceDue', { name })}</Txt> : null}
          <Txt size={14} color={colors.textSoft}>{t('consequenceRule')}</Txt>
          <Txt size={14} color={colors.textSoft}>{t('consequenceChildSees')}</Txt>
          {consequence.resolvedCount > 0 ? (
            <Txt size={14} weight="medium" color="#2F7A57">{t('consequenceResolvedHint', { count: consequence.resolvedCount })}</Txt>
          ) : null}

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
                    accessibilityRole="button"
                    accessibilityState={{ selected: consequence.scheduledDate === date }}
                    style={({ pressed }) => [styles.chip, consequence.scheduledDate === date && styles.chipActive, pressed && { opacity: 0.7 }]}
                  >
                    <Txt weight="medium" size={14}>{WEEKDAY_SHORT[weekdayOf(date)]}</Txt>
                    <Txt size={12} color={colors.textSoft}>{shortDate(date)}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable onPress={cancelDay} hitSlop={12} style={styles.textAction} accessibilityRole="button">
                <Txt weight="medium" size={14} color={colors.textSoft}>{t('cancelDay')}</Txt>
              </Pressable>
            </View>
          ) : (
            <View style={styles.row}>
              <Pressable onPress={() => setChoosing(true)} hitSlop={12} style={styles.textAction} accessibilityRole="button">
                <Txt weight="medium" color={colors.link}>{t('changeDay')}</Txt>
              </Pressable>
              <Pressable onPress={cancelDay} hitSlop={12} style={styles.textAction} accessibilityRole="button">
                <Txt weight="medium" color={colors.textSoft}>{t('cancelDay')}</Txt>
              </Pressable>
              <View style={{ flex: 1 }} />
              {canComplete ? <Button label={t('markCompleted')} color={colors.text} onPress={complete} style={styles.smallButton} /> : null}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

// ---------- Friday weekly pay ----------

/** After this hour (Israel time) on Friday, an unpaid week is shown as a fallback. The job runs at 06:00. */
const FALLBACK_HOUR = 9;

/**
 * Fallback only: weekly pay normally moves to the balance automatically on Friday at 06:00.
 * If a week is still unpaid by Friday 09:00 (e.g. the server job didn't run), it appears here
 * with a "pay now" button. The server recalculates the amount and pays each week only once.
 */
export function PayoutBanner({ familyId, uid, child }: { familyId: string; uid: string; child: Child }) {
  const today = israelDate();
  const lastFriday = lastFridayOnOrBefore(today);
  const fridays = [addDays(lastFriday, -14), addDays(lastFriday, -7), lastFriday];
  const rangeStart = periodForFriday(fridays[0]).start;
  const rangeEnd = addDays(lastFriday, -1);
  const overdue = (friday: string) => friday < today || (friday === today && israelParts(new Date()).hour >= FALLBACK_HOUR);

  const summary = useSummary(familyId, child.id);
  const tasks = useTasks(familyId, child.id);
  const done = useDoneRange(familyId, child.id, rangeStart, rangeEnd);
  const excused = useExcusedRange(familyId, child.id, rangeStart, rangeEnd);
  const payouts = usePayouts(familyId, child.id);
  const maxAgorot = useWeeklyMaxAgorot(familyId);
  if (summary.loading || tasks.loading || done.loading || excused.loading || payouts.loading) return null;

  const rows = fridays
    .filter(overdue)
    .map((friday) => {
      const period = periodForFriday(friday);
      const request = payouts.data.find((p) => p.periodId === friday);
      const preview = computePayout({ tasks: tasks.data, done: done.data, excused: excused.data, ...period, maxAgorot });
      return { friday, period, request, preview };
    })
    .filter((r) => r.period.end > summary.data.paidThrough && r.request?.status == null && r.preview.scheduledDays > 0);
  if (rows.length === 0) return null;

  const allExcused = (preview: PayoutResult) => preview.excusedDays === preview.scheduledDays;

  function confirm(friday: string, period: { start: string; end: string }, preview: PayoutResult) {
    const params = {
      name: child.name,
      amount: formatIls(preview.amountAgorot),
      start: shortDate(period.start),
      end: shortDate(period.end),
      done: preview.choresDone,
      total: preview.choresScheduled,
    };
    Alert.alert(
      t('confirmPayoutTitle'),
      allExcused(preview) ? t('confirmPayoutBodyExcused', params) : t('confirmPayoutBody', params),
      [
        { text: t('cancel'), style: 'cancel' },
        { text: t('confirmPayout'), onPress: () => requestPayout(familyId, child.id, friday, uid) },
      ],
    );
  }

  return <PayoutNotice child={child} rows={rows} allExcused={allExcused} confirm={confirm} />;
}

function PayoutNotice({
  child,
  rows,
  allExcused,
  confirm,
}: {
  child: Child;
  rows: { friday: string; period: { start: string; end: string }; request?: { status?: string | null }; preview: PayoutResult }[];
  allExcused: (preview: PayoutResult) => boolean;
  confirm: (friday: string, period: { start: string; end: string }, preview: PayoutResult) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.notice}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.noticeLine}>
        <Icon name="reminder" size={17} color={colors.link} />
        <Txt style={{ flex: 1 }}>{t('noticePayout', { name: child.name })}</Txt>
        <Txt weight="medium" color={colors.link}>{open ? t('noticeHide') : t('noticeDetails')}</Txt>
      </Pressable>
      {open ? (
        <View style={styles.noticeBody}>
          <Txt size={14} color={colors.textSoft}>{t('payoutFallbackNote')}</Txt>
          {rows.map(({ friday, period, request, preview }) => (
            <View key={friday} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Txt weight="medium">
                  {allExcused(preview)
                    ? t('payoutAllExcused', { name: child.name, amount: formatIls(preview.amountAgorot) })
                    : t('payoutLine', { name: child.name, done: preview.choresDone, total: preview.choresScheduled, amount: formatIls(preview.amountAgorot) })}
                </Txt>
                <Txt size={13} color={colors.textSoft}>{t('payoutPeriod', { start: shortDate(period.start), end: shortDate(period.end) })}</Txt>
              </View>
              {request ? (
                <Txt size={13} color={colors.textSoft}>{t('payoutProcessing')}</Txt>
              ) : (
                <Button label={t('confirmPayout')} color={colors.text} onPress={() => confirm(friday, period, preview)} style={styles.smallButton} />
              )}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: 8 },
  noticeLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  noticeBody: { gap: 10, paddingStart: 25 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, minHeight: 48, minWidth: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.divider },
  chipActive: { borderWidth: 2, borderColor: colors.link },
  textAction: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  smallButton: { minHeight: 44, paddingHorizontal: 18 },
});
