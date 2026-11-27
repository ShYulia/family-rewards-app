import { Redirect, Stack } from 'expo-router';
import { useSessionState } from '@/lib/session';
import { colors } from '@/theme';

/** Only parent accounts can open these screens (the security rules enforce the same). */
export default function ParentLayout() {
  const state = useSessionState();
  if (state.status !== 'ready' || state.session.role !== 'parent') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
