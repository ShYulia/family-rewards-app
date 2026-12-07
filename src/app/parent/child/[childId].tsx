import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Flower, Heart, SadFace } from '@/components/Art';
import { MoneyPanel } from '@/components/MoneyPanel';
import { Tabs } from '@/components/Tabs';
import { TaskManager } from '@/components/TaskManager';
import { TextSheet } from '@/components/TextSheet';
import { WeekView } from '@/components/WeekView';
import { Card, Loading, Screen, Txt } from '@/components/Ui';
import { t } from '@/i18n';
import {
  removeEvent,
  setEventNote,
  useChildren,
  useEvents,
  useFamilyChoices,
  useHeartThreshold,
  useMembers,
  useSummary,
  type BehaviorEvent,
  type EventKind,
} from '@/lib/data';
import { dayAndTime } from '@/lib/format';
import { useSession } from '@/lib/session';
import { accentFor, colors, radius } from '@/theme';

type Sheet = { mode: 'note' | 'remove'; event: BehaviorEvent } | null;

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

            {events.loading ? (
              <Loading />
            ) : events.data.length === 0 ? (
              <Txt color={colors.textSoft} style={{ textAlign: 'center' }}>{t('emptyHistory')}</Txt>
            ) : (
              events.data.map((e) => (
                <Card key={e.id} style={[styles.event, e.removed && styles.removed]}>
                  <View style={styles.row}>
                    {e.kind === 'heart' ? <Heart size={24} color={e.removed ? colors.heartEmpty : colors.heart} /> : <SadFace size={24} />}
                    <View style={{ flex: 1 }}>
                      <Txt weight="medium">{dayAndTime(e.localDate, e.createdAt)}</Txt>
                      <Txt size={14} color={colors.textSoft}>
                        {t('by', { who: members[e.createdBy]?.displayName ?? '' })}
                        {e.pending ? ` · ${t('pendingSync')}` : ''}
                        {e.removed ? ` · ${t('removed')}${e.removeReason ? ` (${e.removeReason})` : ''}` : ''}
                      </Txt>
                    </View>
                  </View>
                  {e.note ? <Txt style={e.removed && styles.struck}>{e.note}</Txt> : null}
                  {!e.removed ? (
                    <View style={styles.actions}>
                      <Pressable onPress={() => setSheet({ mode: 'note', event: e })} hitSlop={8}>
                        <Txt weight="medium" color={accent.deep}>{t('editNote')}</Txt>
                      </Pressable>
                      <Pressable onPress={() => setSheet({ mode: 'remove', event: e })} hitSlop={8}>
                        <Txt weight="medium" color={colors.textSoft}>{t('remove')}</Txt>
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
        placeholder={sheet?.event.kind === 'sad' ? t('notePlaceholderSad') : t('notePlaceholderHeart')}
        initialValue={sheet?.event.note ?? ''}
        onClose={() => setSheet(null)}
        onConfirm={(text) => {
          if (sheet) setEventNote(familyId, sheet.event.kind, sheet.event.id, text);
          setSheet(null);
        }}
      />
      <TextSheet
        visible={sheet?.mode === 'remove'}
        title={t('removeTitle')}
        body={t('removeBody')}
        placeholder={t('removeReasonPlaceholder')}
        confirmLabel={t('remove')}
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

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tabs: { flexDirection: 'row', gap: 8, backgroundColor: colors.card, borderRadius: radius.pill, padding: 6 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.pill },
  event: { gap: 8, padding: 14 },
  removed: { opacity: 0.55 },
  struck: { textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', gap: 20 },
});
