import Constants from 'expo-constants';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { router } from 'expo-router';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Butterfly } from '@/components/Art';
import { ChildCard } from '@/components/ChildCard';
import { Icon } from '@/components/KidBadge';
import { ConsequenceBanner } from '@/components/ParentBanners';
import { ParentTasksCard, useNow } from '@/components/ParentTasks';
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
  useParentTasks,
  useWaitingChoices,
  type Child,
  type EventKind,
} from '@/lib/data';
import { israelDate } from '@/lib/dates';
import { dayLabel } from '@/lib/format';
import { unregisterThisDevice } from '@/lib/push';
import { signOutEverywhere, useSession } from '@/lib/session';
import { groupParentTasks, isOverdue } from '@/lib/parentTasks';
import { colors, planner, radius, shadow } from '@/theme';

interface LastAction {
  kind: EventKind;
  id: string;
  child: Child;
}

/**
 * The parent home screen (D98), warm again: cream background, rounded cards with soft shadows. It
 * answers three questions — what needs attention (one card, only when there is something), what
 * each girl has today (her card), and what the parents still have to do (short to-do cards that
 * open the planner). Today's date opens the weekly board; less frequent actions are in the menu.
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
  // The menu opens just below the butterfly, wherever the status bar or a camera cutout puts it.
  const insets = useSafeAreaInsets();
  const menuButton = useRef<ComponentRef<typeof View>>(null);
  const [menuTop, setMenuTop] = useState<number | null>(null);
  const openMenu = () => {
    setMenuTop(null);
    menuButton.current?.measureInWindow((_x, y, _w, h) => setMenuTop(h > 0 ? y + h + 4 : null));
    setMenuOpen(true);
  };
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

  const parents = [members[uid] ?? { uid, displayName: myName }, ...(session.superAdmin ? otherParents : [])];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen decor={false} background={colors.background} contentStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1, alignItems: 'flex-start', gap: 6 }}>
            <Txt weight="bold" size={26} style={{ lineHeight: 34 }}>{t('hello', { name: myName })}</Txt>
            <Pressable
              onPress={() => router.push('/parent/week')}
              accessibilityRole="button"
              accessibilityLabel={t('homeDateA11y', { date: dayLabel(israelDate()) })}
              style={({ pressed }) => [styles.datePill, pressed && { opacity: 0.7 }]}
            >
              <Icon name="calendar" size={17} color={colors.textSoft} />
              <Txt weight="medium" size={15}>{dayLabel(israelDate())}</Txt>
              <Icon name="chevronEnd" size={15} color={colors.textSoft} />
            </Pressable>
          </View>
          <Pressable ref={menuButton} onPress={openMenu} accessibilityRole="button" accessibilityLabel={t('menu')} style={({ pressed }) => [styles.menuButton, pressed && { opacity: 0.6 }]}>
            <Butterfly size={44} />
          </Pressable>
        </View>

        {/* Only when there is something to do: one line each, details on tap. Empty = no card. */}
        <View style={styles.attention}>
          <ConsequenceBanner familyId={familyId} uid={uid} kids={children.data} />
          {waiting.data.map((c) => (
            <View key={c.id} style={styles.noticeLine}>
              <Icon name="heart" size={18} color={colors.heart} />
              <Txt style={{ flex: 1 }}>{t('choiceWaitingFor', { name: childName(c.childId) })}</Txt>
            </View>
          ))}
          {parents.map((p) => (
            <OverdueLine key={p.uid} familyId={familyId} assigneeUid={p.uid} name={p.uid === uid ? t('parentTasksMine') : p.displayName} />
          ))}
        </View>

        {/* Each parent's own to-do list (D88, D92) comes first, above the girls' cards, for both parents. */}
        <ParentTasksCard familyId={familyId} uid={uid} superAdmin={session.superAdmin} assigneeUid={uid} heading={t('parentTasksMine')} members={members} />

        {children.data.map((child) => (
          <ChildCard key={child.id} familyId={familyId} child={child} threshold={threshold} uid={uid} onRecord={record} />
        ))}

        {/* Mom, the Super Admin, also sees the other parent's list, after the girls' cards (unchanged). */}
        {session.superAdmin
          ? otherParents.map((p) => (
              <ParentTasksCard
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
      </Screen>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)} accessibilityLabel={t('cancel')} />
        <View style={[styles.menu, { top: menuTop ?? insets.top + MENU_OFFSET }]}>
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

/** "אבא · משימה אחת באיחור" in the attention card; nothing when no task is overdue. Opens the planner. */
function OverdueLine({ familyId, assigneeUid, name }: { familyId: string; assigneeUid: string; name: string }) {
  const now = useNow();
  const count = groupParentTasks(useParentTasks(familyId, assigneeUid).data).open.filter((task) => isOverdue(task, now)).length;
  if (count === 0) return null;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/parent/planner', params: { who: assigneeUid } })}
      accessibilityRole="link"
      style={({ pressed }) => [styles.noticeLine, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.lateMark}>
        <Txt weight="bold" size={13} color="#FFFFFF">!</Txt>
      </View>
      <Txt style={{ flex: 1 }}>{count === 1 ? t('attentionOverdueOne', { name }) : t('attentionOverdue', { name, count })}</Txt>
      <Icon name="chevronEnd" size={18} color={colors.textSoft} />
    </Pressable>
  );
}

function MenuItem({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.6 }]}>
      <Txt size={17}>{label}</Txt>
    </Pressable>
  );
}

/** Fallback when the butterfly can't be measured: content top padding + butterfly height + a small gap, below the safe top. */
const MENU_OFFSET = 64;

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 60, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginHorizontal: 4, marginBottom: 2 },
  datePill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.card, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 13, minHeight: 40, ...shadow },
  menuButton: { width: 52, height: 48, alignItems: 'center', justifyContent: 'center' },
  // No vertical padding: with nothing inside, the card has no height and doesn't show.
  attention: { backgroundColor: '#F3EEFD', borderRadius: radius.lg, paddingHorizontal: 14, overflow: 'hidden' },
  noticeLine: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  lateMark: { width: 20, height: 20, borderRadius: 10, backgroundColor: planner.overdue, alignItems: 'center', justifyContent: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(58,46,66,0.3)' },
  menu: { position: 'absolute', end: 16, minWidth: 240, backgroundColor: colors.card, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: 4, shadowColor: '#3A2E42', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  menuItem: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  version: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
});
