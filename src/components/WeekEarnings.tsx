import { StyleSheet, View } from 'react-native';
import { datesBetween, dayValue, weekdayOf } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import type { WeekEarnings as Earnings } from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { formatIls } from '@/lib/money';
import { colors as base, radius } from '@/theme';
import { Coin } from './Art';
import { Card, Txt } from './Ui';

type DayState = 'earned' | 'excused' | 'missed' | 'upcoming' | 'none';

function dayStates(earnings: Earnings, today: string): { date: string; state: DayState }[] {
  return datesBetween(earnings.start, earnings.end).map((date) => {
    const day = earnings.result.days.find((d) => d.date === date);
    if (!day) return { date, state: 'none' };
    if (day.excused) return { date, state: 'excused' };
    if (day.earned) return { date, state: 'earned' };
    return { date, state: date < today ? 'missed' : 'upcoming' };
  });
}

const STATE_STYLE: Record<DayState, { bg: string; border: string; fg: string; mark: string }> = {
  earned: { bg: '#D9F2E6', border: base.success, fg: '#2E7D5B', mark: '✓' },
  excused: { bg: '#EEE8FB', border: base.lavender, fg: '#6E5BB5', mark: '🌷' },
  missed: { bg: '#F4F1F3', border: '#E2DCE0', fg: base.textSoft, mark: '·' },
  upcoming: { bg: '#FFFFFF', border: base.line, fg: base.textSoft, mark: '' },
  none: { bg: 'transparent', border: base.line, fg: base.textSoft, mark: '—' },
};

const STATE_LABEL: Record<DayState, 'dayEarned' | 'dayExcusedShort' | 'dayMissed' | 'dayUpcoming' | 'dayNoChores'> = {
  earned: 'dayEarned',
  excused: 'dayExcusedShort',
  missed: 'dayMissed',
  upcoming: 'dayUpcoming',
  none: 'dayNoChores',
};

/**
 * This week's pocket money so far (4 ₪ per fully completed or excused Sunday–Thursday day),
 * shown separately from the balance. Paid into the balance on Friday morning.
 */
export function WeekEarnings({
  earnings,
  child = false,
  large = false,
  compact = false,
  textColor = base.text,
  softColor = base.textSoft,
}: {
  earnings: Earnings;
  child?: boolean;
  large?: boolean;
  /** one-line version for the parent's child card */
  compact?: boolean;
  textColor?: string;
  softColor?: string;
}) {
  const today = israelDate();
  const days = dayStates(earnings, today);
  const amount = formatIls(earnings.result.amountAgorot);
  const max = formatIls(earnings.maxAgorot);
  const earnedDays = earnings.result.completedDays + earnings.result.excusedDays;

  const pills = (
    <View style={styles.pills}>
      {days.map(({ date, state }) => {
        const look = STATE_STYLE[state];
        const size = compact ? 30 : large ? 52 : 42;
        return (
          <View
            key={date}
            accessible
            accessibilityLabel={`${WEEKDAY_SHORT[weekdayOf(date)]}: ${t(STATE_LABEL[state])}`}
            style={[styles.pill, { width: size, minHeight: size, backgroundColor: look.bg, borderColor: look.border }]}
          >
            <Txt weight="bold" size={compact ? 11 : large ? 16 : 13} color={look.fg}>{WEEKDAY_SHORT[weekdayOf(date)]}</Txt>
            {!compact ? <Txt size={large ? 15 : 12} color={look.fg}>{look.mark}</Txt> : null}
          </View>
        );
      })}
    </View>
  );

  if (compact) {
    return (
      <View style={styles.compact}>
        <Txt weight="medium" color={textColor}>
          {t('weekShort')}: <Txt weight="bold" color={textColor}>{amount}</Txt>
          <Txt size={13} color={softColor}> / {max}</Txt>
        </Txt>
        {pills}
      </View>
    );
  }

  return (
    <Card style={[styles.card, large && styles.cardLarge]}>
      <View style={styles.header}>
        <Coin size={large ? 44 : 34} />
        <View style={{ flex: 1 }}>
          <Txt color={softColor} size={large ? 17 : 14}>{child ? t('childWeekEarningsTitle') : t('weekEarningsTitle')}</Txt>
          <Txt weight="bold" size={large ? 32 : 24} color={textColor}>{t('weekEarningsAmount', { amount, max })}</Txt>
        </View>
      </View>
      {pills}
      <Txt size={large ? 15 : 13} color={softColor}>
        {earnings.result.scheduledDays === 0
          ? t('weekEarningsNoChores')
          : `${t('weekEarningsDays', { earned: earnedDays, total: earnings.result.scheduledDays })} · ${t('weekEarningsRule', { amount: formatIls(dayValue(earnings.maxAgorot)) })}`}
      </Txt>
      <Txt size={large ? 15 : 13} color={softColor}>{t('weekEarningsPaysOn', { date: shortDate(earnings.friday) })}</Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  cardLarge: { padding: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pills: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pill: { borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  compact: { gap: 6 },
});
