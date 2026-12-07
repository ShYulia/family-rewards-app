import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { dayValue } from '@shared/week';
import { Flower } from '@/components/Art';
import { TaskManager } from '@/components/TaskManager';
import { Card, Loading, Screen, Txt } from '@/components/Ui';
import { t } from '@/i18n';
import { useChildren, useWeeklyMaxAgorot } from '@/lib/data';
import { formatIls } from '@/lib/money';
import { useSession } from '@/lib/session';
import { colors } from '@/theme';

/** All household chores of both children in one place (parents only; the layout guards it). */
export default function Chores() {
  const { familyId, uid } = useSession();
  const children = useChildren(familyId);
  const maxAgorot = useWeeklyMaxAgorot(familyId);
  if (children.loading) return <Loading />;

  return (
    <Screen>
      <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back} accessibilityRole="button">
        <Txt weight="medium" color={colors.heart}>{t('back')}</Txt>
      </Pressable>
      <View style={styles.header}>
        <Flower size={40} petal={colors.mint} />
        <Txt weight="bold" size={26}>{t('choresTitle')}</Txt>
      </View>
      <Card>
        <Txt size={14} color={colors.textSoft}>{t('choresRule', { amount: formatIls(dayValue(maxAgorot)) })}</Txt>
      </Card>
      {children.data.map((child) => (
        <TaskManager key={child.id} familyId={familyId} childId={child.id} childName={child.name} uid={uid} kids={children.data} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
