import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { addDays, weekdayOf } from '@shared/week';
import { dayLabel as dayText } from '@/lib/format';
import { t, WEEKDAY_SHORT } from '@/i18n';
import { cancelConsequence, completeConsequence, scheduleConsequence, useOpenConsequences, type Child, type Consequence } from '@/lib/data';
import { israelDate, shortDate } from '@/lib/dates';
import { colors } from '@/theme';
import { Icon } from './KidBadge';
import { Button, Txt } from './Ui';


// ---------- Tablet-free day consequences (parents only) ----------

export function ConsequenceBanner({ familyId, uid, kids }: { familyId: string; uid: string; kids: Child[] }) {
  const open = useOpenConsequences(familyId).data;
  if (open.length === 0) return null;
  return (
    <View style={{ gap: 4 }}>
      {open.map((c) => (
        <ConsequenceCard key={c.id} familyId={familyId} uid={uid} consequence={c} name={kids.find((ch) => ch.id === c.childId)?.name ?? ''} />
      ))}
    </View>
  );
}

function ConsequenceCard({ familyId, uid, consequence, name }: { familyId: string; uid: string; consequence: Consequence; name: string }) {
  const today = israelDate();
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(consequence.status === 'due');
  const scheduled = consequence.status === 'scheduled' && consequence.scheduledDate;
  const canComplete = scheduled && consequence.scheduledDate! <= today;

  function complete() {
    Alert.alert(t('confirmCompleteTitle'), dayText(consequence.scheduledDate!), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('markCompleted'), onPress: () => completeConsequence(familyId, consequence.id, uid) },
    ]);
  }

  // Resolving a reminder never cancels the day by itself (D85): parents decide here.
  function cancelDay() {
    Alert.alert(t('confirmCancelDayTitle', { name }), t('confirmCancelDayBody'), [
      { text: t('keepDay'), style: 'cancel' },
      { text: t('cancelDay'), onPress: () => cancelConsequence(familyId, consequence.id, uid) },
    ]);
  }

  return (
    <View style={styles.notice}>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.noticeLine}>
        <Icon name="reminder" size={17} color={colors.link} />
        <Txt style={{ flex: 1 }}>{scheduled ? t('consequenceScheduled', { name, day: dayText(consequence.scheduledDate!) }) : t('noticeConsequenceDue', { name })}</Txt>
        <Txt weight="medium" color={colors.link}>{open ? t('noticeHide') : scheduled ? t('noticeDetails') : t('noticeChooseDay')}</Txt>
      </Pressable>

      {open ? (
        <View style={styles.noticeBody}>
          {!scheduled ? <Txt size={14} color={colors.textSoft}>{t('consequenceDue', { name })}</Txt> : null}
          <Txt size={14} color={colors.textSoft}>{t('consequenceRule')}</Txt>
          <Txt size={14} color={colors.textSoft}>{t('consequenceChildSees')}</Txt>
          {consequence.resolvedCount > 0 ? (
            <Txt size={14} weight="medium" color="#2F7A57">{t('consequenceResolvedHint', { count: consequence.resolvedCount })}</Txt>
          ) : null}

          {choosing || !scheduled ? (
            <View style={{ gap: 6 }}>
              <Txt weight="medium" size={14}>{t('chooseDay')}</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((date) => (
                  <Pressable
                    key={date}
                    onPress={() => {
                      scheduleConsequence(familyId, consequence.id, date, uid);
                      setChoosing(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: consequence.scheduledDate === date }}
                    style={({ pressed }) => [styles.chip, consequence.scheduledDate === date && styles.chipActive, pressed && { opacity: 0.7 }]}
                  >
                    <Txt weight="medium" size={14}>{WEEKDAY_SHORT[weekdayOf(date)]}</Txt>
                    <Txt size={12} color={colors.textSoft}>{shortDate(date)}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable onPress={cancelDay} hitSlop={12} style={styles.textAction} accessibilityRole="button">
                <Txt weight="medium" size={14} color={colors.textSoft}>{t('cancelDay')}</Txt>
              </Pressable>
            </View>
          ) : (
            <View style={styles.row}>
              <Pressable onPress={() => setChoosing(true)} hitSlop={12} style={styles.textAction} accessibilityRole="button">
                <Txt weight="medium" color={colors.link}>{t('changeDay')}</Txt>
              </Pressable>
              <Pressable onPress={cancelDay} hitSlop={12} style={styles.textAction} accessibilityRole="button">
                <Txt weight="medium" color={colors.textSoft}>{t('cancelDay')}</Txt>
              </Pressable>
              <View style={{ flex: 1 }} />
              {canComplete ? <Button label={t('markCompleted')} color={colors.text} onPress={complete} style={styles.smallButton} /> : null}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: 8 },
  noticeLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  noticeBody: { gap: 10, paddingStart: 25 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, minHeight: 48, minWidth: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.divider },
  chipActive: { borderWidth: 2, borderColor: colors.link },
  textAction: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  smallButton: { minHeight: 44, paddingHorizontal: 18 },
});
