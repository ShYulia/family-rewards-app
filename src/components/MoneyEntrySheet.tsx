import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { t } from '@/i18n';
import { formatIls, parseIls } from '@/lib/money';
import { cleanReason, MAX_TEXT } from '@/lib/reason';
import { colors, fonts, radius } from '@/theme';
import { Tabs } from './Tabs';
import { Button, Txt } from './Ui';
import { SHEET_SCROLL, useSheetInsets } from '@/lib/useSheetBottomPadding';

/** Add money to the balance, or deduct it (D91). Stored as a 'bonus' or a 'purchase' entry. */
export type MoneyDirection = 'add' | 'subtract';

interface MoneyEntrySheetProps {
  visible: boolean;
  childName: string;
  initialDirection?: MoneyDirection;
  /** The current balance in agorot: a deduction can't be larger (the server checks it too). */
  balanceAgorot: number;
  onSave: (direction: MoneyDirection, agorot: number, description: string) => void;
  onClose: () => void;
}

/** Parent sheet to add or deduct any amount, with a required description. Amount in shekels; sent in agorot. */
export function MoneyEntrySheet(props: MoneyEntrySheetProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {/* Mounted only while open, so every entry starts with an empty form. */}
      {props.visible ? <MoneyEntryForm {...props} /> : null}
    </Modal>
  );
}

function MoneyEntryForm({ childName, initialDirection = 'add', balanceAgorot, onSave, onClose }: MoneyEntrySheetProps) {
  const sheet = useSheetInsets();
  const [direction, setDirection] = useState<MoneyDirection>(initialDirection);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const agorot = parseIls(amount);
  const adding = direction === 'add';

  function save() {
    if (agorot == null) return setError(t('invalidAmount'));
    const text = cleanReason(description);
    if (text == null) return setError(t('noteRequired'));
    if (!adding && agorot > balanceAgorot) return setError(t('notEnoughBalance', { balance: formatIls(balanceAgorot) }));
    onSave(direction, agorot, text);
  }

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior="padding" style={[styles.wrap, { paddingTop: sheet.top }]}>
        <ScrollView style={[styles.sheet, SHEET_SCROLL]} contentContainerStyle={[styles.sheetContent, { paddingBottom: sheet.bottom }]} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={19}>{childName}</Txt>
          <Tabs
            tabs={[
              { key: 'add', label: t('moneyAddAction') },
              { key: 'subtract', label: t('moneySubtractAction') },
            ]}
            value={direction}
            onChange={(d) => {
              setDirection(d);
              setError(null);
            }}
            accent={adding ? colors.mint : colors.sadSoft}
          />

          <Txt weight="medium" size={15}>{t('amountLabel')}</Txt>
          <TextInput
            accessibilityLabel={t('amountLabel')}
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

          <Txt weight="medium" size={15}>
            {t('descriptionLabel')}
            <Txt weight="bold" color={colors.sad}> *</Txt>
          </Txt>
          <TextInput
            accessibilityLabel={t('descriptionLabel')}
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              setError(null);
            }}
            placeholder={adding ? t('addNotePlaceholder') : t('subtractNotePlaceholder')}
            placeholderTextColor={colors.textSoft}
            maxLength={MAX_TEXT}
            style={styles.input}
          />

          {agorot != null ? (
            <Txt color={colors.textSoft}>
              {adding ? t('willAdd') : t('willSubtract')}{' '}
              <Txt weight="bold" color={adding ? colors.success : colors.text}>{formatIls(adding ? agorot : -agorot, true)}</Txt>
            </Txt>
          ) : null}
          {error ? <Txt color={colors.heart}>{error}</Txt> : null}
          <View style={styles.row}>
            <Button label={t('save')} onPress={save} style={{ flex: 1 }} />
            <Button label={t('cancel')} color={colors.line} textColor={colors.text} onPress={onClose} style={{ flex: 1 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(74,59,82,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 0 },
  sheetContent: { gap: 10 },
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
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
});
