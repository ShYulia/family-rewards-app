import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { addMoneyEntry, useMoneyEntries, useSummary, useWeekEarnings, type MoneyEntry } from '@/lib/data';
import { shortDate } from '@/lib/dates';
import { dayAndTime, dayLabel } from '@/lib/format';
import { formatIls } from '@/lib/money';
import { colors, radius } from '@/theme';
import { Coin, Flower } from './Art';
import { MoneyEntrySheet, type MoneyDirection } from './MoneyEntrySheet';
import { Card, Txt } from './Ui';
import { WeekEarnings } from './WeekEarnings';

/** Pocket-money wallet: available balance, this week's earnings (separately), history; parents can add entries. */
export function MoneyPanel({
  familyId,
  childId,
  childName,
  parent,
  uid,
  large = false,
  accent,
}: {
  familyId: string;
  childId: string;
  childName: string;
  parent: boolean;
  uid?: string;
  large?: boolean;
  /** parent details screen: the girl's colour (not used on the tablet) */
  accent?: string;
}) {
  const { data: summary } = useSummary(familyId, childId);
  const entries = useMoneyEntries(familyId, childId).data.filter((e) => parent || e.status === 'applied');
  const [sheet, setSheet] = useState<MoneyDirection | null>(null);
  const earnings = useWeekEarnings(familyId, childId, summary.paidThrough);

  const sheet_ = parent && uid ? (
    <MoneyEntrySheet
      visible={sheet != null}
      childName={childName}
      initialDirection={sheet ?? 'add'}
      balanceAgorot={summary.moneyAgorot}
      onClose={() => setSheet(null)}
      onSave={(direction, agorot, description) => {
        addMoneyEntry(familyId, childId, direction === 'add' ? 'bonus' : 'purchase', agorot, description, uid);
        setSheet(null);
      }}
    />
  ) : null;

  // Parents: a calm balance, two text actions and a clean history list (no cards).
  if (parent) {
    return (
      <View style={{ gap: 4 }}>
        <Txt size={14} color={colors.textSoft}>{t('inTheBank')}</Txt>
        <Txt weight="medium" size={40} style={{ lineHeight: 48 }}>{formatIls(summary.moneyAgorot)}</Txt>
        <Txt size={14} color={colors.textSoft}>{t('weekLine', { amount: formatIls(earnings.result.amountAgorot), max: formatIls(earnings.maxAgorot) })}</Txt>
        {uid ? (
          <View style={styles.links}>
            {(['add', 'subtract'] as const).map((direction) => (
              <Pressable key={direction} accessibilityRole="button" onPress={() => setSheet(direction)} hitSlop={8} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
                <Txt weight="medium" color={accent ?? colors.link}>{direction === 'add' ? t('moneyAddAction') : t('moneySubtractAction')}</Txt>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Txt weight="medium" size={18} style={{ marginTop: 18 }}>{t('moneyHistory')}</Txt>
        {entries.length === 0 ? (
          <Txt color={colors.textSoft}>{t('moneyEmpty')}</Txt>
        ) : (
          entries.map((entry) => <EntryRow key={entry.id} entry={entry} parent large={false} plain />)
        )}
        {sheet_}
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      <Card style={[styles.balanceCard]}>
        <Coin size={large ? 72 : 56} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt color={colors.textSoft} size={large ? 18 : 15}>{parent ? t('balanceTotal') : t('childBalance')}</Txt>
          <Txt weight="bold" size={large ? 44 : 34}>{formatIls(summary.moneyAgorot)}</Txt>
        </View>
      </Card>
      <WeekEarnings earnings={earnings} child={!parent} large={large} />

      {parent && uid ? (
        <View style={styles.actions}>
          {(['add', 'subtract'] as const).map((direction) => (
            <Pressable
              key={direction}
              accessibilityRole="button"
              onPress={() => setSheet(direction)}
              style={({ pressed }) => [styles.action, direction === 'add' ? styles.actionAdd : styles.actionSubtract, pressed && { opacity: 0.8 }]}
            >
              <Txt weight="bold">{direction === 'add' ? t('moneyAddAction') : t('moneySubtractAction')}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Txt weight="bold" size={large ? 20 : 17}>{t('moneyHistory')}</Txt>
      {entries.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Flower size={28} petal={colors.butter} />
          <Txt color={colors.textSoft}>{t('moneyEmpty')}</Txt>
        </Card>
      ) : (
        entries.map((entry) => <EntryRow key={entry.id} entry={entry} parent={parent} large={large} />)
      )}

      {parent && uid ? (
        <MoneyEntrySheet
          visible={sheet != null}
          childName={childName}
          initialDirection={sheet ?? 'add'}
          balanceAgorot={summary.moneyAgorot}
          onClose={() => setSheet(null)}
          onSave={(direction, agorot, description) => {
            addMoneyEntry(familyId, childId, direction === 'add' ? 'bonus' : 'purchase', agorot, description, uid);
            setSheet(null);
          }}
        />
      ) : null}
    </View>
  );
}

function entryDelta(entry: MoneyEntry): number {
  if (entry.delta != null) return entry.delta;
  return entry.type === 'purchase' || entry.reversal ? -entry.amount : entry.amount;
}

/** Manual entries read as "הוספה" (added) or "הורדה" (deducted); older corrections keep "תיקון". */
export function entryTypeLabel(type: MoneyEntry['type'], reversal = false): string {
  switch (type) {
    case 'weekly':
      return t('weeklyPay');
    case 'bonus':
      return t('moneyAdd');
    case 'purchase':
      return t('moneySubtract');
    case 'chore':
      return reversal ? t('choreReversal') : t('choreCredit');
    case 'excused':
      return reversal ? t('excusedReversal') : t('excusedCredit');
    case 'transition':
      return t('transitionCredit');
    default:
      return t('correction');
  }
}

/**
 * The two lines of a history row. Every subtitle starts with Hebrew words so RTL alignment never
 * depends on a leading number. Chore and excused-day lines (D99) name the day they belong to,
 * which can differ from the day the parent ticked it.
 */
export function entryText(entry: MoneyEntry, parent: boolean): { title: string; subtitle: string } {
  const typeLabel = entryTypeLabel(entry.type, entry.reversal || (entry.delta != null && entry.delta < 0));
  if (entry.type === 'chore') {
    return { title: entry.note ?? typeLabel, subtitle: `${typeLabel} · ${t('creditForDay', { day: dayLabel(entry.localDate) })}` };
  }
  if (entry.type === 'excused') {
    return { title: typeLabel, subtitle: t('creditForDay', { day: dayLabel(entry.localDate) }) };
  }
  if ((entry.type === 'weekly' || entry.type === 'transition') && entry.periodStart && entry.periodEnd) {
    const period = t('payoutPeriod', { start: shortDate(entry.periodStart), end: shortDate(entry.periodEnd) });
    const detail =
      entry.type === 'weekly' && entry.daysScheduled != null
        ? entry.choresScheduled != null && entry.choresScheduled > 0
          ? ` · ${t('choresShort', { done: entry.choresDone ?? 0, total: entry.choresScheduled })}`
          : ` · ${t('daysShort', { done: (entry.daysCompleted ?? 0) + (entry.daysExcused ?? 0), total: entry.daysScheduled })}`
        : parent && entry.expected != null
          ? ` · ${entry.completed}/${entry.expected}`
          : '';
    return { title: typeLabel, subtitle: period + detail };
  }
  return { title: entry.type === 'weekly' || entry.type === 'transition' ? typeLabel : entry.note ?? typeLabel, subtitle: `${typeLabel} · ${dayAndTime(entry.localDate, entry.createdAt)}` };
}

function EntryRow({ entry, parent, large, plain = false }: { entry: MoneyEntry; parent: boolean; large: boolean; plain?: boolean }) {
  const delta = entryDelta(entry);
  const rejected = entry.status === 'rejected';
  const { title, subtitle } = entryText(entry, parent);
  const Box = plain ? View : Card;
  return (
    <Box style={[plain ? styles.plainEntry : styles.entry, rejected && { opacity: 0.55 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="medium" size={large ? 18 : 15} style={rejected && styles.struck}>{title}</Txt>
        <Txt size={large ? 14 : 12} color={colors.textSoft}>
          {subtitle}
          {rejected ? ` · ${entry.rejectReason === 'insufficient' ? t('rejectedInsufficient') : t('rejectedInvalid')}` : ''}
          {!rejected && entry.pending ? ` · ${t('processing')}` : ''}
        </Txt>
      </View>
      <Txt weight={plain ? 'medium' : 'bold'} size={large ? 20 : plain ? 15 : 17} color={rejected ? colors.textSoft : delta > 0 ? (plain ? colors.done : colors.success) : colors.text}>
        {formatIls(delta, true)}
      </Txt>
    </Box>
  );
}

const styles = StyleSheet.create({
  balanceCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#FFF8E1' },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 2 },
  actionAdd: { borderColor: colors.mint },
  actionSubtract: { borderColor: colors.sadSoft },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  plainEntry: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  links: { flexDirection: 'row', gap: 24, marginTop: 6 },
  link: { minHeight: 44, justifyContent: 'center' },
  struck: { textDecorationLine: 'line-through' },
});
