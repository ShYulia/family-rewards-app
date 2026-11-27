import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { t } from '@/i18n';
import { useEvents, useSummary, type Child, type EventKind, type Member } from '@/lib/data';
import { relativeTime } from '@/lib/format';
import { accentFor, colors, radius } from '@/theme';
import { Flower, Heart, SadFace } from './Art';
import { HeartBar } from './HeartGarden';
import { Card, Txt } from './Ui';

/** Ignore a second tap on the same button within this window (accidental double tap). */
const DOUBLE_TAP_MS = 1200;

export function ChildCard({
  familyId,
  child,
  threshold,
  members,
  onRecord,
}: {
  familyId: string;
  child: Child;
  threshold: number;
  members: Record<string, Member>;
  onRecord: (kind: EventKind, child: Child) => void;
}) {
  const accent = accentFor(child.order);
  const { data: summary } = useSummary(familyId, child.id);
  const { data: recent } = useEvents(familyId, child.id, 'heart', 5);
  const last = recent.find((e) => !e.removed);
  const lastTap = useRef<Record<EventKind, number>>({ heart: 0, sad: 0 });
  const [bursts, setBursts] = useState(0);

  function tap(kind: EventKind) {
    const now = Date.now();
    if (now - lastTap.current[kind] < DOUBLE_TAP_MS) return;
    lastTap.current[kind] = now;
    if (kind === 'heart') setBursts((n) => n + 1);
    onRecord(kind, child);
  }

  return (
    <Card style={[styles.card, { borderColor: accent.main }]}>
      <Pressable onPress={() => router.push({ pathname: '/parent/child/[childId]', params: { childId: child.id } })} style={styles.header}>
        <Flower size={34} petal={accent.main} />
        <Txt weight="bold" size={24} style={{ flex: 1 }}>{child.name}</Txt>
        <Txt weight="medium" color={accent.deep}>{t('history')}</Txt>
      </Pressable>

      <View style={styles.progressRow}>
        <Heart size={22} />
        <Txt weight="bold" size={18}>{t('heartsProgress', { count: summary.heartProgress, total: threshold })}</Txt>
      </View>
      <HeartBar filled={summary.heartProgress} total={threshold} />
      <Txt size={14} color={colors.textSoft}>
        {last
          ? t('lastHeart', { who: members[last.createdBy]?.displayName ?? '', when: relativeTime(last.createdAt) })
          : t('noHeartsYet')}
      </Txt>

      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('giveHeart')} ${child.name}`}
          onPress={() => tap('heart')}
          style={({ pressed }) => [styles.bigButton, styles.heartButton, pressed && styles.pressed]}
        >
          <Heart size={40} color="#FFFFFF" shine={false} />
          <Txt weight="bold" size={18} color="#FFFFFF">{t('giveHeart')}</Txt>
          {Array.from({ length: Math.min(bursts, 3) }, (_, i) => (
            <FloatUpHeart key={bursts - i} />
          ))}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('recordSad')} ${child.name}`}
          onPress={() => tap('sad')}
          style={({ pressed }) => [styles.bigButton, styles.sadButton, pressed && styles.pressed]}
        >
          <SadFace size={34} />
          <Txt weight="bold" size={16} color={colors.sad}>{t('recordSad')}</Txt>
        </Pressable>
      </View>
    </Card>
  );
}

/** A small heart that rises and fades out of the button after a tap. */
function FloatUpHeart() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -70 * progress.value }, { scale: 0.8 + 0.6 * progress.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, style]}>
      <Heart size={30} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, borderWidth: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 6 },
  bigButton: {
    height: 84,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  heartButton: { flex: 2, backgroundColor: colors.heart, flexDirection: 'row', gap: 10 },
  sadButton: { flex: 1, backgroundColor: colors.sadSoft },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  burst: { position: 'absolute', top: 6 },
});
