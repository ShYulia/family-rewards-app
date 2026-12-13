import Constants from 'expo-constants';
import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Butterfly, Flower, Heart } from '@/components/Art';
import { ChildCard } from '@/components/ChildCard';
import { ConsequenceBanner, PayoutBanner } from '@/components/ParentBanners';
import { TextSheet } from '@/components/TextSheet';
import { Toast } from '@/components/Toast';
import { Card, Loading, Message, Screen, Txt } from '@/components/Ui';
import { ParentTasksPanel } from '@/components/ParentTasks';
import { t } from '@/i18n';
import { cleanReason, REASON_SUGGESTIONS } from '@/lib/reason';
import {
  recordEvent,
  removeEvent,
  setEventNote,
  useChildren,
  useHeartThreshold,
  useMembers,
  useWaitingChoices,
  type Child,
  type EventKind,
} from '@/lib/data';
import { unregisterThisDevice } from '@/lib/push';
import { signOutEverywhere, useSession } from '@/lib/session';
import { colors, radius } from '@/theme';

interface LastAction {
  kind: EventKind;
  id: string;
  child: Child;
}

export default function ParentHome() {
  const session = useSession();
  const { familyId, uid } = session;
  const children = useChildren(familyId);
  const members = useMembers(familyId);
  const threshold = useHeartThreshold(familyId);
  const waiting = useWaitingChoices(familyId);

  const [last, setLast] = useState<LastAction | null>(null);
  const [noteFor, setNoteFor] = useState<LastAction | null>(null);
  // A reminder is only recorded once its reason is entered (D87).
  const [reasonFor, setReasonFor] = useState<Child | null>(null);
  const hideToast = useCallback(() => setLast(null), []);

  function record(kind: EventKind, child: Child) {
    if (kind === 'sad') {
      setReasonFor(child);
      return;
    }
    const id = recordEvent(familyId, kind, child.id, uid);
    setLast({ kind, id, child });
  }

  function recordReminder(child: Child, text: string) {
    const reason = cleanReason(text);
    if (!reason) return; // the sheet doesn't allow it; just in case
    const id = recordEvent(familyId, 'sad', child.id, uid, reason);
    setLast({ kind: 'sad', id, child });
  }

  function undo() {
    if (!last) return;
    removeEvent(familyId, last.kind, last.id, uid, t('undoReason'));
    setLast(null);
  }

  function confirmSignOut() {
    Alert.alert(t('signOut'), t('signOutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('signOut'), style: 'destructive', onPress: () => signOutEverywhere(unregisterThisDevice) },
    ]);
  }

  if (children.loading) return <Loading />;
  if (children.error) return <Message title={t('loadError')} body={children.error} />;

  const myName = members[uid]?.displayName || session.displayName;
  const otherParents = Object.values(members).filter((m) => m.role === 'parent' && m.uid !== uid);
  const childName = (id: string) => children.data.find((c) => c.id === id)?.name ?? '';

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Txt weight="bold" size={26}>{t('hello', { name: myName })}</Txt>
            <Txt color={colors.textSoft}>{t('parentSubtitle')}</Txt>
          </View>
          <Pressable onPress={confirmSignOut} hitSlop={10} accessibilityRole="button">
            <Butterfly size={48} />
          </Pressable>
        </View>

        <ConsequenceBanner familyId={familyId} uid={uid} kids={children.data} />

        {/* Every parent's own to-do list (D88), Mom's too (D92). Mom, the Super Admin, also manages the other parent's below. */}
        <ParentTasksPanel familyId={familyId} uid={uid} superAdmin={session.superAdmin} assigneeUid={uid} heading={t('parentTasksMine')} members={members} />

        {children.data.map((child) => (
          <PayoutBanner key={child.id} familyId={familyId} uid={uid} child={child} />
        ))}

        {waiting.data.length > 0 ? (
          <Card style={styles.banner}>
            <Heart size={28} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt weight="bold">{t('choicesWaiting', { count: waiting.data.length })}</Txt>
              {waiting.data.map((c) => (
                <Txt key={c.id} size={14} color={colors.textSoft}>{t('choiceWaitingFor', { name: childName(c.childId) })}</Txt>
              ))}
            </View>
          </Card>
        ) : null}

        <View style={styles.cards}>
          {children.data.map((child) => (
            <View key={child.id} style={styles.cardWrap}>
              <ChildCard familyId={familyId} child={child} threshold={threshold} members={members} uid={uid} onRecord={record} />
            </View>
          ))}
        </View>

        {session.superAdmin
          ? otherParents.map((p) => (
              <ParentTasksPanel
                key={p.uid}
                familyId={familyId}
                uid={uid}
                superAdmin
                assigneeUid={p.uid}
                heading={t('parentTasksOf', { name: p.displayName })}
                members={members}
              />
            ))
          : null}

        <Pressable onPress={() => router.push('/parent/chores')} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.8 }}>
          <Card style={styles.choresLink}>
            <Flower size={28} petal={colors.mint} />
            <Txt weight="bold" style={{ flex: 1 }}>{t('manageChores')}</Txt>
            <Txt weight="bold" color={colors.textSoft}>‹</Txt>
          </Card>
        </Pressable>
        {/* Which APK this phone runs, so problems can be matched to the right build. */}
        <Txt size={12} color={colors.textSoft} style={{ textAlign: 'center' }}>
          {t('appVersion', { version: Constants.expoConfig?.version ?? '', build: String(Constants.expoConfig?.extra?.buildCommit ?? 'dev') })}
        </Txt>
      </Screen>

      {last ? (
        <Toast
          message={t(last.kind === 'heart' ? 'heartSaved' : 'sadSaved', { name: last.child.name })}
          onHide={hideToast}
          actions={[
            // A reminder already has its reason; a heart can get an optional note.
            ...(last.kind === 'heart' ? [{ label: t('addNote'), onPress: () => { setNoteFor(last); setLast(null); } }] : []),
            { label: t('undo'), onPress: undo },
          ]}
        />
      ) : null}

      <TextSheet
        visible={reasonFor != null}
        title={t('reasonSheetTitle', { name: reasonFor?.name ?? '' })}
        body={t('reasonSheetBody')}
        label={t('reasonLabel')}
        placeholder={t('reasonPlaceholder')}
        required
        suggestions={REASON_SUGGESTIONS}
        confirmLabel={t('reasonConfirm')}
        confirmColor={colors.sad}
        onClose={() => setReasonFor(null)}
        onConfirm={(text) => {
          if (reasonFor) recordReminder(reasonFor, text);
          setReasonFor(null);
        }}
      />
      <TextSheet
        visible={noteFor != null}
        title={noteFor?.kind === 'sad' ? t('noteTitleSad') : t('noteTitleHeart', { name: noteFor?.child.name ?? '' })}
        placeholder={noteFor?.kind === 'sad' ? t('notePlaceholderSad') : t('notePlaceholderHeart')}
        confirmColor={noteFor?.kind === 'sad' ? colors.sad : colors.heart}
        onClose={() => setNoteFor(null)}
        onConfirm={(text) => {
          if (noteFor && text.trim()) setEventNote(familyId, noteFor.kind, noteFor.id, text);
          setNoteFor(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 110 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.heartSoft, borderRadius: radius.md },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  cardWrap: { flexGrow: 1, flexBasis: 320 },
  choresLink: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
