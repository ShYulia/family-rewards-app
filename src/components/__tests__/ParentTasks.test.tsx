import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ParentTask } from '@/lib/parentTasks';

const mockTasks: ParentTask[] = [];
const mockSetDone = jest.fn();
const mockCreate = jest.fn();

jest.mock('@/lib/data', () => ({
  useParentTasks: () => ({ data: mockTasks, loading: false, error: null }),
  setParentTaskDone: (...args: unknown[]) => mockSetDone(...args),
  createParentTask: (...args: unknown[]) => mockCreate(...args),
  updateParentTask: jest.fn(),
  deleteParentTask: jest.fn(),
}));

// eslint-disable-next-line import/first
import { ParentTasksPanel } from '../ParentTasks';

const NOW = new Date('2026-12-09T14:30:00Z'); // 16:30 in Israel
const members = {
  mom: { uid: 'mom', displayName: 'אמא', role: 'parent' as const, superAdmin: true },
  dad: { uid: 'dad', displayName: 'אבא', role: 'parent' as const, superAdmin: false },
};
const task = (id: string, extra: Partial<ParentTask> = {}): ParentTask => ({
  id,
  assigneeUid: 'dad',
  title: id,
  description: null,
  dueAt: null,
  done: false,
  doneBy: null,
  doneAt: null,
  createdBy: 'mom',
  createdAt: new Date('2026-12-01T08:00:00Z'),
  deleted: false,
  notifiedAt: null,
  pending: false,
  ...extra,
});

beforeEach(() => {
  mockTasks.length = 0;
  mockTasks.push(
    task('לאסוף את הילדות', { dueAt: new Date('2026-12-09T14:00:00Z'), description: 'מהחוג' }),
    task('לקנות חלב', { createdBy: 'dad' }),
    task('להזמין תור לרופא', { dueAt: new Date('2026-12-10T08:00:00Z') }),
    task('לתקן את הברז', { done: true, doneBy: 'dad', doneAt: new Date('2026-12-09T10:00:00Z') }),
    task('נמחקה', { deleted: true }),
  );
  mockSetDone.mockReset();
  mockCreate.mockReset();
});

const renderAs = async (who: 'mom' | 'dad') =>
  await render(
    <ParentTasksPanel
      familyId="f"
      uid={who}
      superAdmin={who === 'mom'}
      assigneeUid="dad"
      heading={who === 'dad' ? 'המשימות שלי' : 'המשימות של אבא'}
      members={members}
      now={NOW}
    />,
  );

describe('Dad: "המשימות שלי" (D88, D89)', () => {
  it('lists open tasks, overdue ones highlighted, deleted ones hidden, done ones in a separate history', async () => {
    await renderAs('dad');
    expect(screen.getByText('המשימות שלי')).toBeTruthy();
    expect(screen.getByText('פתוחות: 3 · באיחור: 1')).toBeTruthy();
    expect(screen.getByText('באיחור')).toBeTruthy();
    expect(screen.getByText('מהחוג')).toBeTruthy();
    expect(screen.queryByText('נמחקה')).toBeNull();
    expect(screen.queryByText('לתקן את הברז')).toBeNull();
    await fireEvent.press(screen.getByText(/הושלמו \(1\)/));
    expect(screen.getByText('לתקן את הברז')).toBeTruthy();
    expect(screen.getByText(/סומן על ידי אבא/)).toBeTruthy();
  });

  it('marks a task done (also one Mom gave him)', async () => {
    await renderAs('dad');
    await fireEvent.press(screen.getByLabelText('סימון שבוצעה: לאסוף את הילדות'));
    expect(mockSetDone).toHaveBeenCalledWith('f', 'לאסוף את הילדות', 'dad', true);
  });

  it('can edit only his own task, never one from Mom', async () => {
    await renderAs('dad');
    expect(screen.getAllByRole('button', { name: 'עריכת משימה' })).toHaveLength(1);
    expect(screen.getAllByText('מאמא').length).toBeGreaterThan(0);
  });

  it('can add a task for himself; a title is required, a date needs a time', async () => {
    await renderAs('dad');
    await fireEvent.press(screen.getByRole('button', { name: '+ משימה' }));
    expect(screen.getByText('משימה חדשה שלי')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('מה צריך לעשות'), 'לאסוף חבילה');
    await fireEvent.press(screen.getByText('תאריך ושעה'));
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(screen.getByText('צריך לבחור שעה')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('שעה, למשל 16:00'), '18:15');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).toHaveBeenCalledWith('f', 'dad', 'dad', {
      title: 'לאסוף חבילה',
      description: '',
      dueAt: new Date('2026-12-09T16:15:00Z'),
    });
  });
});

describe('Mom (Super Admin): Dad’s tasks', () => {
  it('sees the same list and can edit every task and tick them', async () => {
    await renderAs('mom');
    expect(screen.getByText('המשימות של אבא')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'עריכת משימה' })).toHaveLength(3);
    await fireEvent.press(screen.getByLabelText('סימון שבוצעה: לקנות חלב'));
    expect(mockSetDone).toHaveBeenCalledWith('f', 'לקנות חלב', 'mom', true);
  });

  it('creates a task for Dad without a date (no notification)', async () => {
    await renderAs('mom');
    await fireEvent.press(screen.getByRole('button', { name: '+ משימה' }));
    expect(screen.getByText('משימה חדשה לאבא')).toBeTruthy();
    expect(screen.getByText(/בלי התראות/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('מה צריך לעשות'), 'להחליף נורה');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).toHaveBeenCalledWith('f', 'dad', 'mom', { title: 'להחליף נורה', description: '', dueAt: null });
  });

  it('the editor says Dad will be notified 30 minutes before a dated task', async () => {
    await renderAs('mom');
    await fireEvent.press(screen.getByRole('button', { name: '+ משימה' }));
    await fireEvent.press(screen.getByText('תאריך ושעה'));
    expect(screen.getByText(/התראה תישלח לטלפון של אבא 30 דקות לפני/)).toBeTruthy();
  });
});
