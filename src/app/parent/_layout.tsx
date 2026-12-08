import { Redirect, Stack } from 'expo-router';
import { useParentPushRegistration } from '@/lib/push';
import { useSessionState, type Session } from '@/lib/session';
import { colors } from '@/theme';

/** Only parent accounts can open these screens (the security rules enforce the same). */
export default function ParentLayout() {
  const state = useSessionState();
  if (state.status !== 'ready' || state.session.role !== 'parent') return <Redirect href="/" />;
  return <ParentStack session={state.session} />;
}

function ParentStack({ session }: { session: Session }) {
  // This phone receives the push reminders of its parent's tasks (D90).
  useParentPushRegistration(session.familyId, session.uid);
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
