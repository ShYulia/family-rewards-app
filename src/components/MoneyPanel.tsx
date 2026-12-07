import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { addMoneyEntry, useMoneyEntries, useSummary, useWeekEarnings, type MoneyEntry } from '@/lib/data';
import { shortDate } from '@/lib/dates';
import { dayAndTime } from '@/lib/format';
import { formatIls } from '@/lib/money';
import { colors, radius } from '@/theme';
import { Coin, Flower } from './Art';
import { MoneyEntrySheet, type MoneyKind } from './MoneyEntrySheet';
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
}: {
  familyId: string;
  childId: string;
  childName: string;
  parent: boolean;
  uid?: string;
  large?: boolean;
}) {
  const { data: summary } = useSummary(familyId, childId);
  const entries = useMoneyEntries(familyId, childId).data.filter((e) => parent || e.status === 'applied');
  const [sheet, setSheet] = useState<MoneyKind | null>(null);
  const earnings = useWeekEarnings(familyId, childId, summary.paidThrough);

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
          {(['purchase', 'bonus', 'correction'] as const).map((kind) => (
            <Pressable key={kind} onPress={() => setSheet(kind)} style={({ pressed }) => [styles.action, pressed && { opacity: 0.8 }]}>
              <Txt weight="bold">{t(kind)}</Txt>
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
          initialKind={sheet ?? 'purchase'}
          onClose={() => setSheet(null)}
          onSave={(kind, signedAgorot, note) => {
            addMoneyEntry(familyId, childId, kind, signedAgorot, note, uid);
            setSheet(null);
          }}
        />
      ) : null}
    </View>
  );
}

function entryDelta(entry: MoneyEntry): number {
  if (entry.delta != null) return entry.delta;
  return entry.type === 'purchase' ? -entry.amount : entry.amount;
}

function EntryRow({ entry, parent, large }: { entry: MoneyEntry; parent: boolean; large: boolean }) {
  const delta = entryDelta(entry);
  const rejected = entry.status === 'rejected';
  const typeLabel = entry.type === 'weekly' ? t('weeklyPay') : t(entry.type);
  const title = entry.type === 'weekly' ? typeLabel : entry.note ?? typeLabel;
  // Every subtitle starts with Hebrew words so RTL alignment never depends on a leading number.
  const subtitle =
    entry.type === 'weekly' && entry.periodStart && entry.periodEnd
      ? t('payoutPeriod', { start: shortDate(entry.periodStart), end: shortDate(entry.periodEnd) }) +
        (entry.daysScheduled != null
          ? entry.choresScheduled != null && entry.choresScheduled > 0
            ? ` · ${t('choresShort', { done: entry.choresDone ?? 0, total: entry.choresScheduled })}`
            : ` · ${t('daysShort', { done: (entry.daysCompleted ?? 0) + (entry.daysExcused ?? 0), total: entry.daysScheduled })}`
          : parent && entry.expected != null
            ? ` · ${entry.completed}/${entry.expected}`
            : '')
      : `${typeLabel} · ${dayAndTime(entry.localDate, entry.createdAt)}`;
  return (
    <Card style={[styles.entry, rejected && { opacity: 0.55 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="medium" size={large ? 18 : 15} style={rejected && styles.struck}>{title}</Txt>
        <Txt size={large ? 14 : 12} color={colors.textSoft}>
          {subtitle}
          {rejected ? ` · ${entry.rejectReason === 'insufficient' ? t('rejectedInsufficient') : t('rejectedInvalid')}` : ''}
          {!rejected && entry.pending ? ` · ${t('processing')}` : ''}
        </Txt>
      </View>
      <Txt weight="bold" size={large ? 20 : 17} color={rejected ? colors.textSoft : delta >= 0 ? colors.success : colors.text}>
        {formatIls(delta, true)}
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  balanceCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#FFF8E1' },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.butter },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  struck: { textDecorationLine: 'line-through' },
});
