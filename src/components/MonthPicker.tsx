import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, weekdayOf } from '@shared/week';
import { t, WEEKDAY_SHORT } from '@/i18n';
import { colors, planner, radius } from '@/theme';
import { Icon } from './KidBadge';
import { Txt } from './Ui';

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'] as const;

/** "YYYY-MM" plus `delta` months. */
function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Any date (D98), without a native date picker: a month at a time, Sunday first, days before
 * `min` disabled. Pure JavaScript, so no new native module and no development build.
 */
export function MonthPicker({
  visible,
  value,
  min,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: string;
  /** "YYYY-MM-DD": the first day that can be chosen */
  min: string;
  onPick: (date: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? <Body value={value} min={min} onPick={onPick} onClose={onClose} /> : null}
    </Modal>
  );
}

function Body({ value, min, onPick, onClose }: { value: string; min: string; onPick: (date: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState((value >= min ? value : min).slice(0, 7));
  const first = `${month}-01`;
  const lead = weekdayOf(first);
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => addDays(first, i));
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  const canGoBack = month > min.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  // The pop-up is edge-to-edge like the app: keep the calendar clear of the system bars, and let it
  // scroll when it is taller than the screen (a phone held sideways).
  const insets = useSafeAreaInsets();

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('cancel')} />
      <ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={[
          styles.center,
          { paddingTop: 20 + insets.top, paddingBottom: 20 + insets.bottom, paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right },
        ]}
      >
        {/* Tapping beside the calendar still closes it. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View style={styles.card}>
          <Txt weight="bold" size={18}>{t('datePickTitle')}</Txt>
          <View style={styles.nav}>
            <Pressable
              onPress={() => setMonth(shiftMonth(month, -1))}
              disabled={!canGoBack}
              accessibilityRole="button"
              accessibilityLabel={t('prevMonth')}
              style={[styles.navButton, !canGoBack && { opacity: 0.3 }]}
            >
              <Icon name="chevronStart" size={20} color={colors.text} />
            </Pressable>
            <Txt weight="medium" size={17}>{`${MONTHS[m - 1]} ${y}`}</Txt>
            <Pressable onPress={() => setMonth(shiftMonth(month, 1))} accessibilityRole="button" accessibilityLabel={t('nextMonth')} style={styles.navButton}>
              <Icon name="chevronEnd" size={20} color={colors.text} />
            </Pressable>
          </View>
          <View style={styles.row}>
            {WEEKDAY_SHORT.map((d) => (
              <View key={d} style={styles.cell}>
                <Txt size={13} color={colors.textSoft}>{d}</Txt>
              </View>
            ))}
          </View>
          {rows.map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((date, i) => {
                if (!date) return <View key={i} style={styles.cell} />;
                const disabled = date < min;
                const selected = date === value;
                return (
                  <Pressable
                    key={date}
                    disabled={disabled}
                    onPress={() => onPick(date)}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled }}
                    accessibilityLabel={date.split('-').reverse().join('.')}
                    style={styles.cell}
                  >
                    <View style={[styles.day, selected && styles.daySelected, date === min && !selected && styles.dayToday]}>
                      <Txt size={15} weight={selected ? 'bold' : 'regular'} color={selected ? '#FFFFFF' : disabled ? colors.divider : colors.text}>
                        {String(Number(date.slice(8)))}
                      </Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Pressable onPress={onClose} accessibilityRole="button" style={styles.close} hitSlop={8}>
            <Txt weight="medium" color={planner.accent}>{t('cancel')}</Txt>
          </Pressable>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  center: { flexGrow: 1, justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 6 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 42 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: planner.accent },
  dayToday: { borderWidth: 1.5, borderColor: planner.ring },
  close: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
});
