import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { israelDate } from '@/lib/dates';

const mockToday = israelDate();
const mockLive = <T,>(data: T) => ({ data, loading: false, error: null });
const mockChores = [
  { id: 'dishes', childId: 'arbel', title: 'לפרוק את מדיח הכלים', time: null, reminderTime: null, order: 0, days: [0, 1, 2, 3, 4, 5, 6], startDate: '2026-01-01', endDate: null },
  { id: 'playroom', childId: 'arbel', title: 'לסדר את חדר המשחקים', time: null, reminderTime: null, order: 1, days: [0, 1, 2, 3, 4, 5, 6], startDate: '2026-01-01', endDate: null },
];

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/data', () => ({
  removeOneTimeTask: jest.fn(),
  setOneTimeTaskDone: jest.fn(),
  setTaskDone: jest.fn(),
  updateOneTimeTask: jest.fn(),
  createOneTimeTask: jest.fn(),
  createTask: jest.fn(),
  changeTaskSchedule: jest.fn(),
  endTask: jest.fn(),
  updateTaskInfo: jest.fn(),
  useDayPlans: () => mockLive(new Map()),
  useDoneRange: () => mockLive(new Set([`${mockToday}_dishes`])),
  useExcusedRange: () => mockLive(new Set()),
  useOneTimeTasks: () => mockLive([]),
  useSummary: () => mockLive({ heartProgress: 14, heartsLifetime: 40, choicesEarned: 0, moneyAgorot: 4650, paidThrough: '' }),
  useTasks: () => mockLive(mockChores),
  useWarningWeek: () => mockLive({ count: 0, consequencesActive: 0, resolved: 0, lastResolvedMs: 0, cleared: 0 }),
  useWeekEarnings: () => ({
    friday: mockToday,
    start: mockToday,
    end: mockToday,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    result: require('@shared/week').computePayout({ tasks: [], done: new Set(), excused: new Set(), start: mockToday, end: mockToday, maxAgorot: 2000 }),
    maxAgorot: 2000,
    loading: false,
  }),
}));

// eslint-disable-next-line import/first
import { ChildCard } from '../ChildCard';

describe('parent home card (D99)', () => {
  it('shows "היום" and each chore’s value, but no daily "X מתוך 4 ₪" amount', async () => {
    await render(<ChildCard familyId="f" child={{ id: 'arbel', name: 'ארבל', order: 0 }} threshold={20} uid="mom" onRecord={() => undefined} />);
    expect(screen.getByText('היום')).toBeTruthy();
    expect(screen.getByText('לפרוק את מדיח הכלים')).toBeTruthy();
    expect(screen.getAllByText(/^⁦2 ₪/)).toHaveLength(2); // each chore keeps its value chip
    expect(screen.queryByText(/מתוך/)).toBeNull();
  });
});
