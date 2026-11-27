import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { t } from '@/i18n';
import { colors, fonts, radius } from '@/theme';
import { Button, Txt } from './Ui';

interface TextSheetProps {
  visible: boolean;
  title: string;
  placeholder: string;
  initialValue?: string;
  confirmLabel?: string;
  confirmColor?: string;
  body?: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}

/** Small bottom sheet with one text field — used for notes and removal reasons. */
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
  onConfirm,
  onClose,
}: TextSheetProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <View style={styles.sheet}>
          <Txt weight="bold" size={19}>{title}</Txt>
          {body ? <Txt color={colors.textSoft}>{body}</Txt> : null}
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
            placeholderTextColor={colors.textSoft}
            maxLength={280}
            multiline
            autoFocus
            style={styles.input}
          />
          <View style={styles.row}>
            <Button label={confirmLabel} color={confirmColor} onPress={() => onConfirm(value)} style={{ flex: 1 }} />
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
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 20,
    paddingBottom: 32,
    gap: 14,
  },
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
  row: { flexDirection: 'row', gap: 12 },
});
