import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

// The home screen's own logic is tested here: which sections appear, in which order, with which
// role-based props. The cards themselves have their own tests, so they are replaced by labels.
let mockSession: { familyId: string; uid: string; displayName: string; role: 'parent'; superAdmin: boolean };

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.5.0', extra: { buildCommit: 'test' } } } }));
jest.mock('@/lib/session', () => ({ useSession: () => mockSession, signOutEverywhere: jest.fn() }));
jest.mock('@/lib/push', () => ({ unregisterThisDevice: jest.fn() }));
jest.mock('@/lib/data', () => ({
  recordEvent: jest.fn(),
  removeEvent: jest.fn(),
  setEventNote: jest.fn(),
  useChildren: () => ({
    data: [
      { id: 'arbel', name: 'ארבל', order: 0 },
      { id: 'naomi', name: 'נעמי', order: 1 },
    ],
    loading: false,
    error: null,
  }),
  useHeartThreshold: () => 20,
  useMembers: () => ({
    mom: { uid: 'mom', displayName: 'אמא', role: 'parent', superAdmin: true },
    dad: { uid: 'dad', displayName: 'אבא', role: 'parent', superAdmin: false },
  }),
  useParentTasks: () => ({ data: [], loading: false, error: null }),
  useWaitingChoices: () => ({ data: [], loading: false, error: null }),
}));
jest.mock('@/components/ParentBanners', () => ({ ConsequenceBanner: () => null }));
jest.mock('@/components/ChildCard', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return { ChildCard: ({ child }: { child: { name: string } }) => <Text>{`child:${child.name}`}</Text> };
});
jest.mock('@/components/ParentTasks', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    useNow: () => new Date('2026-12-17T08:00:00Z'),
    ParentTasksCard: ({ assigneeUid, superAdmin, heading }: { assigneeUid: string; superAdmin: boolean; heading: string }) => (
      <Text>{`tasks:${assigneeUid}:${superAdmin ? 'admin' : 'parent'}:${heading}`}</Text>
    ),
  };
});

// eslint-disable-next-line import/first
import ParentHome from '@/app/parent';

const sections = () => screen.getAllByText(/^(tasks|child):/).map((n) => String(n.props.children));

beforeEach(() => {
  mockSession = { familyId: 'f', uid: 'mom', displayName: 'אמא', role: 'parent', superAdmin: true };
});

describe('parent home: My tasks above the girls’ cards, for both parents', () => {
  it('Mom: greeting, then her tasks, Arbel, Naomi — and Dad’s list after the girls, as before', async () => {
    await render(<ParentHome />);
    expect(screen.getByText('שלום, אמא')).toBeTruthy();
    expect(sections()).toEqual(['tasks:mom:admin:המשימות שלי', 'child:ארבל', 'child:נעמי', 'tasks:dad:admin:המשימות של אבא']);
  });

  it('Dad: greeting, then his tasks, Arbel, Naomi — and no other parent’s list', async () => {
    mockSession = { familyId: 'f', uid: 'dad', displayName: 'אבא', role: 'parent', superAdmin: false };
    await render(<ParentHome />);
    expect(screen.getByText('שלום, אבא')).toBeTruthy();
    expect(sections()).toEqual(['tasks:dad:parent:המשימות שלי', 'child:ארבל', 'child:נעמי']);
  });

  it('role-based behaviour is unchanged: only the Super Admin gets admin rights on the lists', async () => {
    await render(<ParentHome />);
    expect(sections().filter((s) => s.startsWith('tasks:')).every((s) => s.includes(':admin:'))).toBe(true);
    mockSession = { familyId: 'f', uid: 'dad', displayName: 'אבא', role: 'parent', superAdmin: false };
    await render(<ParentHome />);
    expect(sections().filter((s) => s.startsWith('tasks:'))).toEqual(['tasks:dad:parent:המשימות שלי']);
  });
});
