import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { addDays, datesBetween, weekdayOf } from '@shared/week';
import { t, WEEKDAY_LONG, WEEKDAY_SHORT } from '@/i18n';
import { setExcusedRange, usePaidThroughAll, type Child } from '@/lib/data';
import { shortDate } from '@/lib/dates';
import { colors, radius } from '@/theme';
import { Tabs } from './Tabs';
import { Button, Txt } from './Ui';
import { SHEET_SCROLL, useSheetInsets } from '@/lib/useSheetBottomPadding';

const MAX_RANGE_DAYS = 28;

interface ExcuseSheetProps {
  visible: boolean;
  familyId: string;
  uid: string;
  child: Child;
  allChildren: Child[];
  from: string;
  onClose: () => void;
}

/** Excuse (or un-excuse) one day or a range of days, for one child or both children. */
export function ExcuseSheet(props: ExcuseSheetProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {props.visible ? <ExcuseForm {...props} /> : null}
    </Modal>
  );
}

function ExcuseForm({ familyId, uid, child, allChildren, from, onClose }: ExcuseSheetProps) {
  const sheet = useSheetInsets();
  const [who, setWho] = useState<'one' | 'both'>('one');
  const [mode, setMode] = useState<'on' | 'off'>('on');
  const [until, setUntil] = useState(from);
  const paidThrough = usePaidThroughAll(familyId);

  function save() {
    const childIds = who === 'both' ? allChildren.map((c) => c.id) : [child.id];
    setExcusedRange(familyId, childIds, datesBetween(from, until), mode === 'on', uid, paidThrough);
    onClose();
  }

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.wrap, { paddingTop: sheet.top }]}>
        <ScrollView style={[styles.sheet, SHEET_SCROLL]} contentContainerStyle={[styles.sheetContent, { paddingBottom: sheet.bottom }]} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={19}>{t('excuseSheetTitle')}</Txt>
          {allChildren.length > 1 ? (
            <Tabs
              tabs={[
                { key: 'one', label: t('onlyChild', { name: child.name }) },
                { key: 'both', label: t('bothChildren') },
              ]}
              value={who}
              onChange={setWho}
              accent={colors.sadSoft}
            />
          ) : null}
          <Tabs
            tabs={[
              { key: 'on', label: t('excuseOn') },
              { key: 'off', label: t('excuseOff') },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Txt weight="medium">{t('excuseFrom', { day: t('dayLabel', { weekday: WEEKDAY_LONG[weekdayOf(from)], date: shortDate(from) }) })}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {Array.from({ length: MAX_RANGE_DAYS }, (_, i) => addDays(from, i)).map((date) => {
              const inRange = date <= until;
              return (
                <Pressable key={date} onPress={() => setUntil(date)} style={[styles.chip, inRange && styles.chipInRange, date === until && styles.chipEnd]}>
                  <Txt weight="bold" size={14}>{WEEKDAY_SHORT[weekdayOf(date)]}</Txt>
                  <Txt size={12} color={colors.textSoft}>{shortDate(date)}</Txt>
                </Pressable>
              );
            })}
          </ScrollView>
          <Txt size={13} color={colors.textSoft}>{t('excuseNote')}</Txt>
          <View style={styles.row}>
            <Button label={t('save')} color={colors.sad} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 0 },
  sheetContent: { gap: 14 },
  chips: { gap: 6, paddingVertical: 2 },
  chip: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.background, minWidth: 52 },
  chipInRange: { backgroundColor: colors.sadSoft },
  chipEnd: { borderWidth: 2, borderColor: colors.sad },
  row: { flexDirection: 'row', gap: 12 },
});
