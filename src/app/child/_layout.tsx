import { Redirect, Stack } from 'expo-router';
import { useSessionState } from '@/lib/session';
import { colors } from '@/theme';

export default function ChildLayout() {
  const state = useSessionState();
  if (state.status !== 'ready' || state.session.role !== 'child') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
