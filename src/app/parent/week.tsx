import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, KidFlower } from '@/components/KidBadge';
import { Card, Loading, Screen, Txt } from '@/components/Ui';
import { WeekView } from '@/components/WeekView';
import { t } from '@/i18n';
import { useChildren, useMembers, useSummary, type Child } from '@/lib/data';
import { gardenKindFor } from '@/lib/garden';
import { useSession } from '@/lib/session';
import { colors, kidIdentity } from '@/theme';

/**
 * The weekly board (D98), opened from today's date on the home screen: both girls' weeks on one
 * screen, so the home cards stay about today. Each day opens its tasks, excused days and events.
 */
export default function WeekBoard() {
  const { familyId, uid } = useSession();
  const children = useChildren(familyId);
  const members = useMembers(familyId);
  if (children.loading) return <Loading />;
  return (
    <Screen decor={false} contentStyle={styles.content}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10} style={styles.back}>
        <Icon name="chevronStart" size={18} color={colors.textSoft} />
        <Txt size={15} color={colors.textSoft}>{t('back')}</Txt>
      </Pressable>
      <Txt weight="bold" size={28} style={{ lineHeight: 36 }}>{t('weekBoardTitle')}</Txt>
      {children.data.map((child) => (
        <KidWeek key={child.id} familyId={familyId} uid={uid} child={child} all={children.data} members={members} />
      ))}
    </Screen>
  );
}

function KidWeek({ familyId, uid, child, all, members }: { familyId: string; uid: string; child: Child; all: Child[]; members: ReturnType<typeof useMembers> }) {
  const kind = gardenKindFor(child.id, child.order);
  const identity = kidIdentity[kind];
  const { data: summary } = useSummary(familyId, child.id);
  return (
    <Card style={[styles.card, { borderColor: identity.border }]}>
      <View style={styles.head}>
        <KidFlower kind={kind} size={30} />
        <Txt weight="bold" size={20} color={identity.name}>{child.name}</Txt>
      </View>
      <WeekView
        familyId={familyId}
        childId={child.id}
        parent
        uid={uid}
        paidThrough={summary.paidThrough}
        members={members}
        child={child}
        allChildren={all}
        accent={identity.name}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48, gap: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
  card: { borderWidth: 2, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
