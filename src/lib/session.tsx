import { getIdTokenResult, onAuthStateChanged, signOut, type User } from '@react-native-firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { auth } from './firebase';

export type Role = 'parent' | 'child';

/** Who is signed in, from server-set custom claims (see functions/scripts/bootstrap.ts). */
export interface Session {
  uid: string;
  displayName: string;
  familyId: string;
  role: Role;
  childId?: string;
  /** Mom: manages the other parent's tasks (D88). The rules check the same claim. */
  superAdmin: boolean;
}

type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'not-set-up'; email: string | null }
  | { status: 'ready'; session: Session };

const SessionContext = createContext<SessionState>({ status: 'loading' });

async function readSession(user: User): Promise<SessionState> {
  // Prefer a fresh token so role changes made by the bootstrap script are picked up, but fall
  // back to the cached one so the app still opens without internet.
  const token = await getIdTokenResult(user, true).catch(() => getIdTokenResult(user, false));
  const { familyId, role, childId, superAdmin } = token.claims as Record<string, unknown>;
  const valid =
    typeof familyId === 'string' &&
    (role === 'parent' || (role === 'child' && typeof childId === 'string'));
  if (!valid) return { status: 'not-set-up', email: user.email };
  return {
    status: 'ready',
    session: {
      uid: user.uid,
      displayName: user.displayName ?? '',
      familyId: familyId as string,
      role: role as Role,
      childId: role === 'child' ? (childId as string) : undefined,
      superAdmin: role === 'parent' && superAdmin === true,
    },
  };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setState({ status: 'signed-out' });
        return;
      }
      setState({ status: 'loading' });
      readSession(user)
        .then((next) => !cancelled && setState(next))
        .catch(() => !cancelled && setState({ status: 'not-set-up', email: user.email }));
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export function useSessionState(): SessionState {
  return useContext(SessionContext);
}

/** For screens that are only reachable when signed in. */
export function useSession(): Session {
  const state = useContext(SessionContext);
  if (state.status !== 'ready') throw new Error('useSession used outside a signed-in screen');
  return state.session;
}

/** Signs out; a parent's phone first stops receiving their task reminders (D90). */
export async function signOutEverywhere(beforeSignOut?: () => Promise<void>) {
  await beforeSignOut?.().catch(() => undefined);
  return signOut(auth);
}
