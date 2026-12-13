import Constants from 'expo-constants';
import { Fragment, useCallback, useState } from 'react';
import { router } from 'expo-router';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { ChildCard } from '@/components/ChildCard';
import { Icon } from '@/components/KidBadge';
import { ConsequenceBanner, PayoutBanner } from '@/components/ParentBanners';
import { ParentTasksPanel } from '@/components/ParentTasks';
import { TextSheet } from '@/components/TextSheet';
import { Toast } from '@/components/Toast';
import { Loading, Message, Screen, Txt } from '@/components/Ui';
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
import { israelDate } from '@/lib/dates';
import { dayLabel } from '@/lib/format';
import { unregisterThisDevice } from '@/lib/push';
import { signOutEverywhere, useSession } from '@/lib/session';
import { colors, radius } from '@/theme';

interface LastAction {
  kind: EventKind;
  id: string;
  child: Child;
}

/**
 * The parent home screen: today, for both girls, on one calm white page. Each girl keeps her own
 * flower and colour; the week, money and history are on her details screen. Notices (tablet-free
 * day, weekly pay, family choices) appear only when there is something to do.
 */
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
  const [menuOpen, setMenuOpen] = useState(false);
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
    setMenuOpen(false);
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
  const version = t('appVersion', { version: Constants.expoConfig?.version ?? '', build: String(Constants.expoConfig?.extra?.buildCommit ?? 'dev') });

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Screen decor={false} background={colors.surface} contentStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Txt weight="medium" size={28} style={{ lineHeight: 36 }}>{t('hello', { name: myName })}</Txt>
            <Txt size={14} color={colors.textSoft}>{dayLabel(israelDate())}</Txt>
          </View>
          <Pressable onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel={t('menu')} style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}>
            <Icon name="menu" size={22} color={colors.text} />
          </Pressable>
        </View>

        {/* Only when there is something to do: one line each, details on tap. */}
        <View>
          <ConsequenceBanner familyId={familyId} uid={uid} kids={children.data} />
          {children.data.map((child) => (
            <PayoutBanner key={child.id} familyId={familyId} uid={uid} child={child} />
          ))}
          {waiting.data.map((c) => (
            <View key={c.id} style={styles.noticeLine}>
              <Icon name="heart" size={16} color={colors.heart} />
              <Txt style={{ flex: 1 }}>{t('choiceWaitingFor', { name: childName(c.childId) })}</Txt>
            </View>
          ))}
        </View>

        {children.data.map((child, i) => (
          <Fragment key={child.id}>
            {i > 0 ? <View style={styles.divider} /> : null}
            <ChildCard familyId={familyId} child={child} threshold={threshold} uid={uid} onRecord={record} />
          </Fragment>
        ))}

        <View style={styles.divider} />
        {/* Every parent's own to-do list (D88), Mom's too (D92). Mom, the Super Admin, also manages the other parent's. */}
        <ParentTasksPanel familyId={familyId} uid={uid} superAdmin={session.superAdmin} assigneeUid={uid} heading={t('parentTasksMine')} members={members} collapsible />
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
                collapsible
              />
            ))
          : null}
      </Screen>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)} accessibilityLabel={t('cancel')} />
        <View style={styles.menu}>
          <MenuItem
            label={t('manageChores')}
            onPress={() => {
              setMenuOpen(false);
              router.push('/parent/chores');
            }}
          />
          <MenuItem label={t('signOut')} onPress={confirmSignOut} />
          <Txt size={13} color={colors.textSoft} style={styles.version}>{version}</Txt>
        </View>
      </Modal>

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
        confirmColor={colors.link}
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
        confirmColor={colors.text}
        onClose={() => setNoteFor(null)}
        onConfirm={(text) => {
          if (noteFor && text.trim()) setEventNote(familyId, noteFor.kind, noteFor.id, text);
          setNoteFor(null);
        }}
      />
    </View>
  );
}

function MenuItem({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.6 }]}>
      <Txt size={17}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 110, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginEnd: -12 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  noticeLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.divider },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(58,46,66,0.3)' },
  menu: { position: 'absolute', top: 96, end: 16, minWidth: 240, backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: 4, shadowColor: '#3A2E42', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  menuItem: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  version: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
});
