import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Heart, Sprout, WarningMark } from '@/components/Art';
import { Icon, KidFlower } from '@/components/KidBadge';
import { MoneyPanel } from '@/components/MoneyPanel';
import { TaskManager } from '@/components/TaskManager';
import { TextSheet } from '@/components/TextSheet';
import { WeekView } from '@/components/WeekView';
import { Card, Loading, Screen, Txt } from '@/components/Ui';
import { gardenKindFor } from '@/lib/garden';
import { formatIls } from '@/lib/money';
import { t } from '@/i18n';
import { REASON_SUGGESTIONS } from '@/lib/reason';
import {
  removeEvent,
  resolveReminder,
  setEventNote,
  useChildConsequences,
  useChildren,
  useEvents,
  useFamilyChoices,
  useHeartThreshold,
  useMembers,
  useSummary,
  useWarningWeek,
  type BehaviorEvent,
  type Consequence,
  type EventKind,
} from '@/lib/data';
import { dayAndTime, dayLabel } from '@/lib/format';
import { israelDate, shortDate } from '@/lib/dates';
import { sundayOf } from '@shared/week';
import { useSession } from '@/lib/session';
import { colors, kidIdentity, radius } from '@/theme';

type Sheet = { mode: 'note' | 'remove' | 'resolve'; event: BehaviorEvent } | null;

const REPAIR = '#2F7A57';

export default function ChildHistory() {
  const { childId } = useLocalSearchParams<{ childId: string }>();
  const { familyId, uid } = useSession();
  const children = useChildren(familyId);
  const members = useMembers(familyId);
  const threshold = useHeartThreshold(familyId);
  const { data: summary } = useSummary(familyId, childId);
  const choices = useFamilyChoices(familyId, childId);
  const [tab, setTab] = useState<EventKind>('heart');
  const events = useEvents(familyId, childId, tab, 100);
  const consequences = useChildConsequences(familyId, childId, false);
  const daysById = new Map(consequences.data.map((c) => [c.id, c]));
  const [sheet, setSheet] = useState<Sheet>(null);
  const [section, setSection] = useState<'week' | 'money' | 'tasks' | 'history'>('week');
  const warnings = useWarningWeek(familyId, childId, sundayOf(israelDate())).data;

  const child = children.data.find((c) => c.id === childId);
  if (children.loading) return <Loading />;
  if (!child) return null;
  const kind = gardenKindFor(child.id, child.order);
  const identity = kidIdentity[kind];
  const accent = { deep: identity.name };
  const reminders = warnings.count;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Screen decor={false} background={colors.surface} contentStyle={styles.content}>
        <View style={{ gap: 2 }}>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('back')} style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}>
              <Icon name="chevronStart" size={22} color={colors.textSoft} />
            </Pressable>
            <KidFlower kind={kind} size={36} />
            <Txt weight="medium" size={28} color={identity.name} style={{ lineHeight: 36, flexShrink: 1 }}>{child.name}</Txt>
          </View>
          <View style={styles.stats}>
            <Heart size={15} color={identity.heart} shine={false} />
            <Txt size={16} weight="medium">{`\u2066${summary.heartProgress}/${threshold}\u2069`}</Txt>
            <Txt size={16} color={colors.textSoft}>·</Txt>
            <Txt size={16} weight="medium">{formatIls(summary.moneyAgorot)}</Txt>
            {reminders > 0 ? (
              <>
                <Txt size={16} color={colors.textSoft}>·</Txt>
                <Txt size={15} color={colors.link}>{reminders === 1 ? t('remindersWeekOne') : t('remindersWeekMany', { count: reminders })}</Txt>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {(
            [
              { key: 'week', label: t('tabWeek') },
              { key: 'money', label: t('tabMoney') },
              { key: 'tasks', label: t('tabTasks') },
              { key: 'history', label: t('tabHistory') },
            ] as const
          ).map((tab) => {
            const on = tab.key === section;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setSection(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && { borderBottomColor: identity.name }]}
              >
                <Txt size={16} weight={on ? 'medium' : 'regular'} color={on ? identity.name : colors.textSoft}>{tab.label}</Txt>
              </Pressable>
            );
          })}
        </View>

        {section === 'week' ? (
          <WeekView
            familyId={familyId}
            childId={child.id}
            parent
            uid={uid}
            paidThrough={summary.paidThrough}
            members={members}
            child={child}
            allChildren={children.data}
            accent={identity.name}
          />
        ) : null}

        {section === 'money' ? <MoneyPanel familyId={familyId} childId={child.id} childName={child.name} parent uid={uid} accent={identity.name} /> : null}

        {section === 'tasks' ? <TaskManager familyId={familyId} childId={child.id} childName={child.name} uid={uid} kids={children.data} /> : null}

        {section === 'history' ? (
          <>
            <View style={{ gap: 4 }}>
              <Txt color={colors.textSoft}>{t('lifetimeHearts', { count: summary.heartsLifetime })}</Txt>
              <Txt color={colors.textSoft}>{t('choicesEarnedCount', { count: summary.choicesEarned })}</Txt>
              {choices.data
                .filter((c) => c.status === 'waiting')
                .map((c) => (
                  <Txt key={c.id} weight="medium" color={identity.name}>{t('choiceWaitingFor', { name: child.name })}</Txt>
                ))}
            </View>

            <View style={styles.kindTabs}>
              {(['heart', 'sad'] as const).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setTab(k)}
                  style={[styles.kindTab, tab === k && { backgroundColor: k === 'heart' ? colors.heartSoft : colors.sadSoft }]}
                >
                  <Txt weight={tab === k ? 'bold' : 'regular'}>{k === 'heart' ? t('heartsTab') : t('sadTab')}</Txt>
                </Pressable>
              ))}
            </View>

            {tab === 'sad' ? <ConsequenceHistory items={consequences.data} /> : null}
            {tab === 'sad' ? <Txt weight="bold" size={17}>{t('warningHistory')}</Txt> : null}

            {events.loading ? (
              <Loading />
            ) : events.data.length === 0 ? (
              <Txt color={colors.textSoft} style={{ textAlign: 'center' }}>{t('emptyHistory')}</Txt>
            ) : (
              events.data.map((e) => (
                <View key={e.id} style={[styles.event, e.removed && styles.removed]}>
                  <View style={styles.row}>
                    {e.kind === 'heart' ? (
                      <Heart size={24} color={e.removed ? colors.heartEmpty : colors.heart} />
                    ) : e.resolved && !e.removed ? (
                      <Sprout size={24} />
                    ) : (
                      <WarningMark size={24} filled={!e.removed && !e.cleared} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Txt weight="medium">{dayAndTime(e.localDate, e.createdAt)}</Txt>
                      <Txt size={14} color={colors.textSoft}>
                        {t('by', { who: members[e.createdBy]?.displayName ?? '' })}
                        {e.pending ? ` · ${t('pendingSync')}` : ''}
                        {e.removed && e.kind === 'heart' ? ` · ${t('removed')}${e.removeReason ? ` (${e.removeReason})` : ''}` : ''}
                      </Txt>
                      {e.kind === 'sad' ? <ReminderStatus event={e} day={e.consequenceId ? daysById.get(e.consequenceId) : undefined} who={(id) => members[id]?.displayName ?? ''} /> : null}
                    </View>
                  </View>
                  {e.kind === 'sad' ? (
                    // The reason is always shown clearly for reminders (D87); older ones may have none.
                    <View style={styles.reasonBox}>
                      <Txt size={13} weight="medium" color={colors.textSoft}>{t('reasonLabel')}</Txt>
                      {e.note ? (
                        <Txt weight="medium" style={e.removed && styles.struck}>{e.note}</Txt>
                      ) : (
                        <Txt color={colors.textSoft}>{t('reasonMissing')}</Txt>
                      )}
                    </View>
                  ) : e.note ? (
                    <Txt style={e.removed && styles.struck}>{e.note}</Txt>
                  ) : null}
                  {!e.removed ? (
                    <View style={styles.actions}>
                      <Pressable onPress={() => setSheet({ mode: 'note', event: e })} hitSlop={12}>
                        <Txt weight="medium" color={accent.deep}>{e.kind === 'sad' ? t('editReason') : t('editNote')}</Txt>
                      </Pressable>
                      {e.kind === 'sad' && !e.resolved && !e.cleared ? (
                        <Pressable onPress={() => setSheet({ mode: 'resolve', event: e })} hitSlop={12}>
                          <Txt weight="bold" color={REPAIR}>{t('resolveAction')}</Txt>
                        </Pressable>
                      ) : null}
                      <Pressable onPress={() => setSheet({ mode: 'remove', event: e })} hitSlop={12}>
                        <Txt weight="medium" color={colors.textSoft}>{e.kind === 'sad' ? t('removeMistake') : t('remove')}</Txt>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : null}
      </Screen>

      <TextSheet
        visible={sheet?.mode === 'note'}
        title={sheet?.event.kind === 'sad' ? t('noteTitleSad') : t('noteTitleHeart', { name: child.name })}
        placeholder={sheet?.event.kind === 'sad' ? t('reasonPlaceholder') : t('notePlaceholderHeart')}
        label={sheet?.event.kind === 'sad' ? t('reasonLabel') : undefined}
        required={sheet?.event.kind === 'sad'}
        suggestions={sheet?.event.kind === 'sad' ? REASON_SUGGESTIONS : undefined}
        initialValue={sheet?.event.note ?? ''}
        onClose={() => setSheet(null)}
        onConfirm={(text) => {
          if (sheet) setEventNote(familyId, sheet.event.kind, sheet.event.id, text);
          setSheet(null);
        }}
      />
      <TextSheet
        visible={sheet?.mode === 'resolve'}
        title={t('resolveTitle', { name: child.name })}
        body={t('resolveBody')}
        placeholder={t('resolvePlaceholder')}
        confirmLabel={t('resolveConfirm')}
        confirmColor={REPAIR}
        onClose={() => setSheet(null)}
        onConfirm={(note) => {
          if (sheet) resolveReminder(familyId, sheet.event.id, uid, note);
          setSheet(null);
        }}
      />
      <TextSheet
        visible={sheet?.mode === 'remove'}
        title={sheet?.event.kind === 'sad' ? t('removeMistakeTitle') : t('removeTitle')}
        body={sheet?.event.kind === 'sad' ? t('removeMistakeBody') : t('removeBody')}
        placeholder={t('removeReasonPlaceholder')}
        confirmLabel={sheet?.event.kind === 'sad' ? t('removeMistake') : t('remove')}
        confirmColor={colors.sad}
        onClose={() => setSheet(null)}
        onConfirm={(reason) => {
          if (sheet) removeEvent(familyId, sheet.event.kind, sheet.event.id, uid, reason);
          setSheet(null);
        }}
      />
    </View>
  );
}

/**
 * What happened to one reminder (D85, D86, D54): put right by the child, given by mistake,
 * cleared after its tablet-free day, part of a day still to come, or still counting.
 */
function ReminderStatus({ event: e, day, who }: { event: BehaviorEvent; day: Consequence | undefined; who: (uid: string) => string }) {
  const lines: { text: string; color: string; bold?: boolean }[] = [];
  if (e.removed) {
    lines.push({ text: t('reminderMistake', { who: e.removedBy ? who(e.removedBy) : '' }) + (e.removeReason ? ` (${e.removeReason})` : ''), color: colors.textSoft, bold: true });
  } else {
    if (e.resolved) {
      const when = e.resolvedAt ? dayAndTime(israelDate(e.resolvedAt), e.resolvedAt) : '';
      lines.push({ text: t('reminderResolved', { who: e.resolvedBy ? who(e.resolvedBy) : '', when }), color: REPAIR, bold: true });
      if (e.resolveNote) lines.push({ text: `🌱 ${e.resolveNote}`, color: REPAIR });
    }
    if (day && e.cleared) lines.push({ text: day.status === 'completed' ? t('reminderCleared') : t('reminderForgiven'), color: colors.textSoft });
    else if (day && (day.status === 'due' || day.status === 'scheduled')) lines.push({ text: e.resolved ? t('reminderPartOfDayResolved') : t('reminderPartOfDay'), color: colors.sad, bold: !e.resolved });
    else if (!e.resolved && !e.pending) lines.push({ text: t('reminderCounting'), color: colors.textSoft });
  }
  return (
    <>
      {lines.map((l, i) => (
        <Txt key={i} size={14} weight={l.bold ? 'medium' : 'regular'} color={l.color}>{l.text}</Txt>
      ))}
    </>
  );
}

/** The child's tablet-free days, newest first: when each was triggered and what happened to it. */
function ConsequenceHistory({ items }: { items: Consequence[] }) {
  const today = israelDate();
  return (
    <Card style={{ gap: 10 }}>
      <Txt weight="bold" size={17}>{t('consequencesTitle')}</Txt>
      {items.length === 0 ? <Txt color={colors.textSoft}>{t('noConsequences')}</Txt> : null}
      {[...items].reverse().map((c) => (
        <View key={c.id} style={[styles.row, c.status === 'cancelled' && styles.removed]}>
          <WarningMark size={22} filled={c.status !== 'cancelled'} />
          <View style={{ flex: 1 }}>
            <Txt weight="medium">{t('consequenceTriggeredOn', { date: c.dueAt ? dayLabel(israelDate(c.dueAt)) : shortDate(c.weekId) })}</Txt>
            <Txt size={14} color={c.status === 'due' ? colors.sad : colors.textSoft}>{consequenceStatus(c, today)}</Txt>
            {c.resolvedCount > 0 ? <Txt size={13} color={REPAIR}>{t(c.status === 'due' || c.status === 'scheduled' ? 'consequenceResolvedHint' : 'consequenceResolvedCount', { count: c.resolvedCount })}</Txt> : null}
          </View>
        </View>
      ))}
    </Card>
  );
}

function consequenceStatus(c: Consequence, today: string): string {
  switch (c.status) {
    case 'due':
      return t('statusDue');
    case 'scheduled':
      return c.scheduledDate && c.scheduledDate < today ? t('statusScheduledPast', { day: dayLabel(c.scheduledDate) }) : t('statusScheduled', { day: dayLabel(c.scheduledDate ?? today) });
    case 'completed':
      return t('statusCompleted', { day: c.scheduledDate ? dayLabel(c.scheduledDate) : '' });
    case 'cancelled':
      return c.cancelledBy ? t('statusCancelledByParent') : c.cancelledBecauseOf ? t('statusCancelledMistake') : t('statusCancelled');
  }
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 18 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginStart: -12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  tabs: { flexDirection: 'row', gap: 22, borderBottomWidth: 1, borderBottomColor: colors.divider },
  tab: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kindTabs: { flexDirection: 'row', gap: 8, backgroundColor: colors.neutralSoft, borderRadius: radius.pill, padding: 4 },
  kindTab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: radius.pill },
  event: { gap: 6, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  removed: { opacity: 0.55 },
  struck: { textDecorationLine: 'line-through' },
  reasonBox: { gap: 2, backgroundColor: colors.sadSoft, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12 },
  actions: { flexDirection: 'row', gap: 20 },
});
