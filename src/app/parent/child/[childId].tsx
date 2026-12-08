import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Flower, Heart, Sprout, WarningMark } from '@/components/Art';
import { MoneyPanel } from '@/components/MoneyPanel';
import { Tabs } from '@/components/Tabs';
import { TaskManager } from '@/components/TaskManager';
import { TextSheet } from '@/components/TextSheet';
import { WeekView } from '@/components/WeekView';
import { Card, Loading, Screen, Txt } from '@/components/Ui';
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
  type BehaviorEvent,
  type Consequence,
  type EventKind,
} from '@/lib/data';
import { dayAndTime, dayLabel } from '@/lib/format';
import { israelDate, shortDate } from '@/lib/dates';
import { useSession } from '@/lib/session';
import { accentFor, colors, radius } from '@/theme';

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

  const child = children.data.find((c) => c.id === childId);
  if (children.loading) return <Loading />;
  if (!child) return null;
  const accent = accentFor(child.order);

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back}>
          <Txt weight="medium" color={accent.deep}>{t('back')}</Txt>
        </Pressable>

        <View style={styles.header}>
          <Flower size={44} petal={accent.main} />
          <Txt weight="bold" size={28}>{child.name}</Txt>
        </View>

        <Tabs
          tabs={[
            { key: 'week', label: t('tabWeek') },
            { key: 'money', label: t('tabMoney') },
            { key: 'tasks', label: t('tabTasks') },
            { key: 'history', label: t('tabHistory') },
          ]}
          value={section}
          onChange={setSection}
          accent={accent.soft}
        />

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
          />
        ) : null}

        {section === 'money' ? <MoneyPanel familyId={familyId} childId={child.id} childName={child.name} parent uid={uid} /> : null}

        {section === 'tasks' ? <TaskManager familyId={familyId} childId={child.id} childName={child.name} uid={uid} kids={children.data} /> : null}

        {section === 'history' ? (
          <>
            <Card style={{ gap: 6 }}>
              <View style={styles.row}>
                <Heart size={22} />
                <Txt weight="bold">{t('progressNow', { count: summary.heartProgress, total: threshold })}</Txt>
              </View>
              <Txt color={colors.textSoft}>{t('lifetimeHearts', { count: summary.heartsLifetime })}</Txt>
              <Txt color={colors.textSoft}>{t('choicesEarnedCount', { count: summary.choicesEarned })}</Txt>
              {choices.data
                .filter((c) => c.status === 'waiting')
                .map((c) => (
                  <Txt key={c.id} weight="medium" color={colors.heart}>{t('choiceWaitingFor', { name: child.name })}</Txt>
                ))}
            </Card>

            <View style={styles.tabs}>
              {(['heart', 'sad'] as const).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setTab(k)}
                  style={[styles.tab, tab === k && { backgroundColor: k === 'heart' ? colors.heartSoft : colors.sadSoft }]}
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
                <Card key={e.id} style={[styles.event, e.removed && styles.removed, e.kind === 'sad' && e.resolved && !e.removed && styles.resolvedCard]}>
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
                      <Pressable onPress={() => setSheet({ mode: 'note', event: e })} hitSlop={8}>
                        <Txt weight="medium" color={accent.deep}>{e.kind === 'sad' ? t('editReason') : t('editNote')}</Txt>
                      </Pressable>
                      {e.kind === 'sad' && !e.resolved && !e.cleared ? (
                        <Pressable onPress={() => setSheet({ mode: 'resolve', event: e })} hitSlop={8}>
                          <Txt weight="bold" color={REPAIR}>{t('resolveAction')}</Txt>
                        </Pressable>
                      ) : null}
                      <Pressable onPress={() => setSheet({ mode: 'remove', event: e })} hitSlop={8}>
                        <Txt weight="medium" color={colors.textSoft}>{e.kind === 'sad' ? t('removeMistake') : t('remove')}</Txt>
                      </Pressable>
                    </View>
                  ) : null}
                </Card>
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
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tabs: { flexDirection: 'row', gap: 8, backgroundColor: colors.card, borderRadius: radius.pill, padding: 6 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.pill },
  event: { gap: 8, padding: 14 },
  removed: { opacity: 0.55 },
  resolvedCard: { borderWidth: 1.5, borderColor: '#BFE3CF' },
  struck: { textDecorationLine: 'line-through' },
  reasonBox: { gap: 2, backgroundColor: colors.sadSoft, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12 },
  actions: { flexDirection: 'row', gap: 20 },
});
