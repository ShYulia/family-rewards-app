import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { t } from '@/i18n';
import { parseIls } from '@/lib/money';
import { colors, fonts, radius } from '@/theme';
import { Tabs } from './Tabs';
import { Button, Txt } from './Ui';

export type MoneyKind = 'purchase' | 'bonus' | 'correction';

interface MoneyEntrySheetProps {
  visible: boolean;
  childName: string;
  initialKind?: MoneyKind;
  onSave: (kind: MoneyKind, signedAgorot: number, note: string) => void;
  onClose: () => void;
}

/** Parent sheet for a purchase, bonus or correction. Amount in shekels; sent in agorot. */
export function MoneyEntrySheet(props: MoneyEntrySheetProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {/* Mounted only while open, so every entry starts with an empty form. */}
      {props.visible ? <MoneyEntryForm {...props} /> : null}
    </Modal>
  );
}

function MoneyEntryForm({ childName, initialKind = 'purchase', onSave, onClose }: MoneyEntrySheetProps) {
  const [kind, setKind] = useState<MoneyKind>(initialKind);
  const [direction, setDirection] = useState<'add' | 'subtract'>('subtract');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const agorot = parseIls(amount);
    if (agorot == null) return setError(t('invalidAmount'));
    if ((kind === 'purchase' || kind === 'correction') && !note.trim()) return setError(t('noteRequired'));
    const signed = kind === 'correction' && direction === 'subtract' ? -agorot : agorot;
    onSave(kind, signed, note);
  }

  const notePlaceholder = kind === 'purchase' ? t('purchaseNote') : kind === 'bonus' ? t('bonusNote') : t('correctionNote');

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <View style={styles.sheet}>
          <Txt weight="bold" size={19}>{childName}</Txt>
          <Tabs
            tabs={[
              { key: 'purchase', label: t('purchase') },
              { key: 'bonus', label: t('bonus') },
              { key: 'correction', label: t('correction') },
            ]}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setError(null);
            }}
          />
          {kind === 'correction' ? (
            <Tabs
              tabs={[
                { key: 'subtract', label: t('moneySubtract') },
                { key: 'add', label: t('moneyAdd') },
              ]}
              value={direction}
              onChange={setDirection}
              accent={colors.sadSoft}
            />
          ) : null}
          <TextInput
            value={amount}
            onChangeText={(v) => {
              setAmount(v);
              setError(null);
            }}
            placeholder={t('amountPlaceholder')}
            placeholderTextColor={colors.textSoft}
            keyboardType="decimal-pad"
            style={[styles.input, styles.amount]}
          />
          <TextInput
            value={note}
            onChangeText={(v) => {
              setNote(v);
              setError(null);
            }}
            placeholder={notePlaceholder}
            placeholderTextColor={colors.textSoft}
            maxLength={280}
            style={styles.input}
          />
          {error ? <Txt color={colors.heart}>{error}</Txt> : null}
          <View style={styles.row}>
            <Button label={t('save')} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 32, gap: 14 },
  input: {
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.text,
  },
  amount: { fontFamily: fonts.bold, fontSize: 22, writingDirection: 'ltr' },
  row: { flexDirection: 'row', gap: 12 },
});
