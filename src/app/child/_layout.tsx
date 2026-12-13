import { Redirect, Stack } from 'expo-router';
import { useTabletPushRegistration } from '@/lib/push';
import { useSessionState, type Session } from '@/lib/session';
import { colors } from '@/theme';

export default function ChildLayout() {
  const state = useSessionState();
  if (state.status !== 'ready' || state.session.role !== 'child') return <Redirect href="/" />;
  return <ChildStack session={state.session} />;
}

function ChildStack({ session }: { session: Session }) {
  // This tablet receives the push reminders of the girl's one-time tasks (D95).
  useTabletPushRegistration(session.familyId, session.uid);
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
