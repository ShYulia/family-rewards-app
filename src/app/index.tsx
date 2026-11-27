import { Redirect } from 'expo-router';
import { Button, Loading, Message } from '@/components/Ui';
import { t } from '@/i18n';
import { signOutEverywhere, useSessionState } from '@/lib/session';

/** Sends each device to the right place: sign-in, the parent app, or the child's tablet view. */
export default function Index() {
  const state = useSessionState();
  if (state.status === 'loading') return <Loading />;
  if (state.status === 'signed-out') return <Redirect href="/sign-in" />;
  if (state.status === 'not-set-up') {
    return (
      <Message title={t('notSetUpTitle')} body={`${t('notSetUpBody')}\n${state.email ?? ''}`}>
        <Button label={t('signOut')} onPress={() => signOutEverywhere()} />
      </Message>
    );
  }
  return <Redirect href={state.session.role === 'parent' ? '/parent' : '/child'} />;
}
