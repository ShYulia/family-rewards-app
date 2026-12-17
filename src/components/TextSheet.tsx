import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { t } from '@/i18n';
import { colors, fonts, radius } from '@/theme';
import { Button, Txt } from './Ui';
import { SHEET_SCROLL, useSheetInsets } from '@/lib/useSheetBottomPadding';

interface TextSheetProps {
  visible: boolean;
  title: string;
  placeholder: string;
  initialValue?: string;
  confirmLabel?: string;
  confirmColor?: string;
  body?: string;
  /** A label above the field (e.g. "סיבת התזכורת"). */
  label?: string;
  /** The field must contain real text (not only spaces); the confirm button stays disabled until it does. */
  required?: boolean;
  /** Tap-to-fill suggestions shown above the field; the text can still be edited. */
  suggestions?: readonly string[];
  onConfirm: (value: string) => void;
  onClose: () => void;
}

/** Small bottom sheet with one text field — used for notes, reasons and removal reasons. */
export function TextSheet(props: TextSheetProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {/* Mounted only while open, so the field starts fresh every time. */}
      {props.visible ? <TextSheetBody {...props} /> : null}
    </Modal>
  );
}

function TextSheetBody({
  title,
  placeholder,
  initialValue = '',
  confirmLabel = t('save'),
  confirmColor = colors.heart,
  body,
  label,
  required = false,
  suggestions,
  onConfirm,
  onClose,
}: TextSheetProps) {
  const sheet = useSheetInsets();
  const [value, setValue] = useState(initialValue);
  const missing = required && value.trim().length === 0;

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior="padding" style={[styles.wrap, { paddingTop: sheet.top }]}>
        <ScrollView style={[styles.sheet, SHEET_SCROLL]} contentContainerStyle={[styles.sheetContent, { paddingBottom: sheet.bottom }]} keyboardShouldPersistTaps="handled">
          <Txt weight="bold" size={19}>{title}</Txt>
          {body ? <Txt color={colors.textSoft}>{body}</Txt> : null}
          {suggestions && suggestions.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              {suggestions.map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  onPress={() => setValue(s)}
                  style={({ pressed }) => [styles.chip, value === s && styles.chipActive, pressed && { opacity: 0.7 }]}
                >
                  <Txt size={15}>{s}</Txt>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {label ? (
            <Txt weight="medium" size={15}>
              {label}
              {required ? <Txt weight="bold" color={colors.sad}> *</Txt> : null}
            </Txt>
          ) : null}
          <TextInput
            accessibilityLabel={label ?? title}
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
            placeholderTextColor={colors.textSoft}
            maxLength={280}
            multiline
            autoFocus
            style={[styles.input, missing && value.length > 0 && styles.inputInvalid]}
          />
          {missing ? <Txt size={13} color={colors.textSoft}>{t('fieldRequired')}</Txt> : null}
          <View style={styles.row}>
            <Button label={confirmLabel} color={confirmColor} disabled={missing} onPress={() => { if (!missing) onConfirm(value); }} style={{ flex: 1 }} />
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
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 20,
    paddingBottom: 0,
  },
  sheetContent: { gap: 14 },
  input: {
    minHeight: 88,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    padding: 14,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.text,
    textAlignVertical: 'top',
  },
  inputInvalid: { borderWidth: 1.5, borderColor: colors.sad },
  row: { flexDirection: 'row', gap: 12 },
  chips: { gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.sadSoft },
  chipActive: { borderWidth: 1.5, borderColor: colors.sad },
});
