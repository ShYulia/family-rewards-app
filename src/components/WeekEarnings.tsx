import { StyleSheet, View } from 'react-native';
import { datesBetween, dayValue, weekdayOf } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import type { WeekEarnings as Earnings } from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { formatIls } from '@/lib/money';
import { colors as base, radius } from '@/theme';
import { Coin } from './Art';
import { Card, Txt } from './Ui';

type DayState = 'earned' | 'partial' | 'excused' | 'missed' | 'upcoming' | 'none';

function dayStates(earnings: Earnings, today: string): { date: string; state: DayState; agorot: number }[] {
  return datesBetween(earnings.start, earnings.end).map((date) => {
    const day = earnings.result.days.find((d) => d.date === date);
    if (!day) return { date, state: 'none', agorot: 0 };
    const agorot = day.earnedAgorot;
    if (day.excused) return { date, state: 'excused', agorot };
    if (day.earned) return { date, state: 'earned', agorot };
    if (day.done > 0) return { date, state: 'partial', agorot };
    return { date, state: date < today ? 'missed' : 'upcoming', agorot };
  });
}

/** "2", "1.34" — the ₪ sign is in the card's title, the pills only have room for the number. */
const shortAmount = (agorot: number) => (agorot % 100 === 0 ? String(agorot / 100) : (agorot / 100).toFixed(2));

const STATE_STYLE: Record<DayState, { bg: string; border: string; fg: string; mark: string }> = {
  earned: { bg: '#D9F2E6', border: base.success, fg: '#2E7D5B', mark: '✓' },
  partial: { bg: '#FFF4D6', border: '#F2C46B', fg: '#9A6A12', mark: '' },
  excused: { bg: '#EEE8FB', border: base.lavender, fg: '#6E5BB5', mark: '🌷' },
  missed: { bg: '#F4F1F3', border: '#E2DCE0', fg: base.textSoft, mark: '·' },
  upcoming: { bg: '#FFFFFF', border: base.line, fg: base.textSoft, mark: '' },
  none: { bg: 'transparent', border: base.line, fg: base.textSoft, mark: '—' },
};

const STATE_LABEL: Record<DayState, 'dayEarned' | 'dayPartial' | 'dayExcusedShort' | 'dayMissed' | 'dayUpcoming' | 'dayNoChores'> = {
  earned: 'dayEarned',
  partial: 'dayPartial',
  excused: 'dayExcusedShort',
  missed: 'dayMissed',
  upcoming: 'dayUpcoming',
  none: 'dayNoChores',
};

/**
 * This week's pocket money so far (each Sunday–Thursday day is worth 4 ₪, split among its chores;
 * excused days count in full), shown separately from the balance. Paid into the balance on
 * Friday morning. Each day box shows ✓ (whole day), the amount earned (part of the day), 🌷 or ·.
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
  const { choresDone, choresScheduled, excusedDays } = earnings.result;

  const pills = (
    <View style={styles.pills}>
      {days.map(({ date, state, agorot }) => {
        const look = STATE_STYLE[state];
        const size = compact ? 30 : large ? 52 : 42;
        return (
          <View
            key={date}
            accessible
            accessibilityLabel={`${WEEKDAY_SHORT[weekdayOf(date)]}: ${t(STATE_LABEL[state])}${agorot > 0 ? ` ${formatIls(agorot)}` : ''}`}
            style={[styles.pill, { width: size, minHeight: size, backgroundColor: look.bg, borderColor: look.border }]}
          >
            <Txt weight="bold" size={compact ? 11 : large ? 16 : 13} color={look.fg}>{WEEKDAY_SHORT[weekdayOf(date)]}</Txt>
            {!compact ? (
              <Txt size={large ? 15 : 12} weight={state === 'partial' ? 'bold' : 'regular'} color={look.fg}>
                {state === 'partial' ? shortAmount(agorot) : look.mark}
              </Txt>
            ) : null}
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
          : [
              choresScheduled > 0 ? t('weekEarningsDays', { done: choresDone, total: choresScheduled }) : null,
              excusedDays > 0 ? t('weekEarningsExcusedDays', { count: excusedDays }) : null,
              t('weekEarningsRule', { amount: formatIls(dayValue(earnings.maxAgorot)) }),
            ]
              .filter(Boolean)
              .join(' · ')}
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
