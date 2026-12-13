import { signInWithEmailAndPassword } from '@react-native-firebase/auth';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, TextInput, View } from 'react-native';
import { Butterfly, Flower, Heart } from '@/components/Art';
import { Button, Card, Screen, Txt } from '@/components/Ui';
import { t } from '@/i18n';
import { auth } from '@/lib/firebase';
import { useSessionState } from '@/lib/session';
import { colors, fonts, radius } from '@/theme';

/**
 * One-time sign-in per device. Parents use their own accounts; a parent signs each tablet in
 * with that child's account. Sessions persist, so children never need the password.
 */
export default function SignIn() {
  const state = useSessionState();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === 'ready' || state.status === 'not-set-up') return <Redirect href="/" />;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      setError(code.includes('network') ? t('signInNetworkError') : t('signInError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <KeyboardAvoidingView behavior="padding" style={styles.inner}>
        <View style={styles.art}>
          <Flower size={44} petal={colors.mint} />
          <Heart size={84} />
          <Butterfly size={56} />
        </View>
        <Txt weight="bold" size={32} style={styles.center}>{t('appName')}</Txt>
        <Txt size={18} color={colors.textSoft} style={styles.center}>{t('signInSubtitle')}</Txt>
        <Card style={styles.card}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={t('email')}
            placeholderTextColor={colors.textSoft}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            style={[styles.input, styles.ltr]}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t('password')}
            placeholderTextColor={colors.textSoft}
            secureTextEntry
            autoComplete="password"
            onSubmitEditing={submit}
            style={[styles.input, styles.ltr]}
          />
          {error ? <Txt color={colors.heart} style={styles.center}>{error}</Txt> : null}
          <Button label={busy ? t('signingIn') : t('signIn')} onPress={submit} loading={busy} disabled={!email || !password} />
        </Card>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  inner: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 12 },
  art: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12, marginBottom: 8 },
  center: { textAlign: 'center' },
  card: { gap: 14, marginTop: 12 },
  input: {
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.text,
  },
  // Emails and passwords are Latin text; keep them left-to-right inside the Hebrew layout.
  ltr: { writingDirection: 'ltr' },
});
