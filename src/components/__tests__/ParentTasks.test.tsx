import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ParentTask } from '@/lib/parentTasks';

const mockTasks: Record<string, ParentTask[]> = { dad: [], mom: [] };
const mockSetDone = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockReminder = jest.fn();
const mockPush = jest.fn();

jest.mock('@/lib/data', () => ({
  useParentTasks: (_f: string, who: string | null) => ({ data: who ? mockTasks[who] ?? [] : [], loading: false, error: null }),
  setParentTaskDone: (...args: unknown[]) => mockSetDone(...args),
  createParentTask: (...args: unknown[]) => mockCreate(...args),
  updateParentTask: (...args: unknown[]) => mockUpdate(...args),
  setParentTaskReminder: (...args: unknown[]) => mockReminder(...args),
  deleteParentTask: jest.fn(),
}));
jest.mock('expo-router', () => ({ router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn() } }));

// eslint-disable-next-line import/first
import { ParentPlanner, ParentTasksCard } from '../ParentTasks';

const NOW = new Date('2026-12-09T14:30:00Z'); // Wednesday 9.12, 16:30 in Israel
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
  reminderMinutes: 30,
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
  mockTasks.dad = [
    task('לאסוף את הילדות', { dueAt: new Date('2026-12-09T14:00:00Z'), description: 'מהחוג' }), // overdue
    task('לקנות חלב', { createdBy: 'dad' }),
    task('להתקשר לאינסטלטור', { createdBy: 'dad', dueAt: new Date('2026-12-09T17:00:00Z'), reminderMinutes: 60 }),
    task('להחליף נורה', { dueAt: new Date('2026-12-10T16:00:00Z') }),
    task('לחדש ביטוח', { createdBy: 'dad', dueAt: new Date('2027-01-07T07:00:00Z'), reminderMinutes: 1440 }),
    task('לתקן את הברז', { done: true, doneBy: 'dad', doneAt: new Date('2026-12-09T10:00:00Z') }),
    task('נמחקה', { deleted: true }),
  ];
  mockTasks.mom = [
    task('לקבוע תור לרופא שיניים', { assigneeUid: 'mom', createdBy: 'mom', dueAt: new Date('2026-12-09T15:00:00Z') }),
    task('לקנות מתנה לסבתא', { assigneeUid: 'mom', createdBy: 'mom' }),
  ];
  for (const m of [mockSetDone, mockCreate, mockUpdate, mockReminder, mockPush]) m.mockReset();
});

const planner = async (who: 'mom' | 'dad', initialWho?: string) =>
  await render(<ParentPlanner familyId="f" uid={who} superAdmin={who === 'mom'} members={members} now={NOW} initialWho={initialWho} />);

describe('home: a short card per list (D98)', () => {
  it('Dad sees his next three open tasks, the counts, and a link to the planner', async () => {
    await render(<ParentTasksCard familyId="f" uid="dad" superAdmin={false} assigneeUid="dad" heading="המשימות שלי" members={members} now={NOW} />);
    expect(screen.getByText('פתוחות: 5 · באיחור: 1')).toBeTruthy();
    expect(screen.getByText('לאסוף את הילדות')).toBeTruthy();
    expect(screen.getByText('היום 16:00 · באיחור')).toBeTruthy();
    expect(screen.queryByText('לחדש ביטוח')).toBeNull(); // the fourth and fifth are in the planner
    await fireEvent.press(screen.getByText(/עוד 2 · לכל המשימות/));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/parent/planner', params: { who: 'dad' } });
  });

  it('Mom\'s card for Dad\'s list says who created a task only when it wasn\'t her', async () => {
    await render(<ParentTasksCard familyId="f" uid="mom" superAdmin assigneeUid="dad" heading="המשימות של אבא" members={members} now={NOW} />);
    expect(screen.getByText('מאבא')).toBeTruthy(); // "להתקשר לאינסטלטור", made by Dad
    expect(screen.queryByText('מאמא')).toBeNull();
    expect(screen.getByText(/לכל המשימות של אבא/)).toBeTruthy();
  });
});

describe('Dad\'s planner (D98)', () => {
  it('groups open tasks by date, each group in one card; overdue first; completed collapsed', async () => {
    await planner('dad');
    for (const title of ['באיחור', 'היום', 'מחר', 'בהמשך', 'בלי תאריך']) expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    // today/tomorrow rows show only the time; "later" names the day.
    expect(screen.getByText('19:00')).toBeTruthy();
    expect(screen.getByText('שעה לפני')).toBeTruthy();
    expect(screen.getByText('ה׳ 07.01 09:00')).toBeTruthy();
    expect(screen.getByText('יום לפני')).toBeTruthy();
    expect(screen.queryByText('נמחקה')).toBeNull();
    expect(screen.queryByText('לתקן את הברז')).toBeNull();
    await fireEvent.press(screen.getByText('הושלמו (1)'));
    expect(screen.getByText('לתקן את הברז')).toBeTruthy();
    expect(screen.getByText(/סומן על ידי אבא/)).toBeTruthy();
  });

  it('filters: all / the ones he made / the ones from Mom, with counts', async () => {
    await planner('dad');
    expect(screen.getByText('הכול · 5')).toBeTruthy();
    expect(screen.getByText('שלי · 3')).toBeTruthy();
    await fireEvent.press(screen.getByText('מאמא · 2'));
    expect(screen.queryByText('לקנות חלב')).toBeNull();
    expect(screen.getByText('להחליף נורה')).toBeTruthy();
    expect(screen.getAllByText('מאמא').length).toBe(2); // each of Mom's tasks says so
  });

  it('⋮ only on his own tasks; he ticks any of his tasks, Mom\'s too', async () => {
    await planner('dad');
    expect(screen.getAllByRole('button', { name: 'עריכת משימה' })).toHaveLength(3);
    await fireEvent.press(screen.getByLabelText('סימון שבוצעה: לאסוף את הילדות'));
    expect(mockSetDone).toHaveBeenCalledWith('f', 'לאסוף את הילדות', 'dad', true);
  });

  it('adds a task for himself with a date, a time and a reminder a day before', async () => {
    await planner('dad');
    await fireEvent.press(screen.getByRole('button', { name: '+ משימה' }));
    expect(screen.getByText('משימה חדשה שלי')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('מה צריך לעשות'), 'לאסוף חבילה');
    await fireEvent.press(screen.getByText('תאריך ושעה'));
    await fireEvent.press(screen.getByLabelText('מחר 10.12'));
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(screen.getByText('צריך לבחור שעה')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('שעה, למשל 16:00'), '18:15');
    expect(screen.getByText('התראה לטלפון שלך ביום ה׳ 10.12 ב-17:45.')).toBeTruthy(); // 30 minutes by default
    await fireEvent.press(screen.getByRole('radio', { name: 'יום לפני' }));
    expect(screen.getByText('התראה לטלפון שלך ביום ד׳ 09.12 ב-18:15.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).toHaveBeenCalledWith('f', 'dad', 'dad', {
      title: 'לאסוף חבילה',
      description: '',
      dueAt: new Date('2026-12-10T16:15:00Z'),
      reminderMinutes: 1440,
    });
  });

  it('picks any date from the calendar ("אחר")', async () => {
    await planner('dad');
    await fireEvent.press(screen.getByRole('button', { name: '+ משימה' }));
    await fireEvent.changeText(screen.getByLabelText('מה צריך לעשות'), 'אסיפת הורים');
    await fireEvent.press(screen.getByText('תאריך ושעה'));
    await fireEvent.press(screen.getByLabelText('בחירת תאריך'));
    await fireEvent.press(screen.getByLabelText('החודש הבא'));
    await fireEvent.press(screen.getByLabelText('07.01.2027'));
    await fireEvent.changeText(screen.getByLabelText('שעה, למשל 16:00'), '09:00');
    await fireEvent.press(screen.getByText('בלי'));
    expect(screen.getByText(/בלי התראה/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).toHaveBeenCalledWith('f', 'dad', 'dad', {
      title: 'אסיפת הורים',
      description: '',
      dueAt: new Date('2027-01-07T07:00:00Z'),
      reminderMinutes: null,
    });
  });

  it('opens a task from Mom read-only: he chooses his own reminder and marks it done, nothing else', async () => {
    await planner('dad');
    await fireEvent.press(screen.getByRole('button', { name: 'להחליף נורה' }));
    expect(screen.getByText('רק אמא יכולה לשנות או למחוק את המשימה.')).toBeTruthy();
    expect(screen.queryByText('מחיקת המשימה')).toBeNull();
    expect(screen.queryByLabelText('מה צריך לעשות')).toBeNull();
    await fireEvent.press(screen.getByText('10 דק׳'));
    expect(mockReminder).toHaveBeenCalledWith('f', 'להחליף נורה', 'dad', 10);
    await fireEvent.press(screen.getByText('✓ בוצעה'));
    expect(mockSetDone).toHaveBeenCalledWith('f', 'להחליף נורה', 'dad', true);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('edits his own task with the full editor, keeping its reminder', async () => {
    await planner('dad');
    const row = screen.getByRole('button', { name: 'להתקשר לאינסטלטור' });
    await fireEvent.press(row);
    expect(screen.getByText('עריכת משימה')).toBeTruthy();
    expect(within(screen.getByRole('radio', { checked: true, name: 'שעה' })).getByText('שעה')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockUpdate).toHaveBeenCalledWith('f', 'להתקשר לאינסטלטור', 'dad', expect.objectContaining({ reminderMinutes: 60 }));
  });
});

describe('Mom\'s planner (Super Admin)', () => {
  it('her own list, or Dad\'s, where she edits everything and adds for him', async () => {
    await planner('mom');
    expect(screen.getByText('שלי · 2')).toBeTruthy();
    expect(screen.getByText('לקנות מתנה לסבתא')).toBeTruthy();
    await fireEvent.press(screen.getByText('של אבא · 5'));
    expect(screen.getByText('להחליף נורה')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'עריכת משימה' })).toHaveLength(5);
    await fireEvent.press(screen.getByRole('button', { name: '+ משימה' }));
    expect(screen.getByText('משימה חדשה לאבא')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('מה צריך לעשות'), 'לאסוף את הילדות');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreate).toHaveBeenCalledWith('f', 'dad', 'mom', { title: 'לאסוף את הילדות', description: '', dueAt: null, reminderMinutes: 30 });
  });

  it('opens on Dad\'s list from his home card; the editor names Dad\'s phone', async () => {
    await planner('mom', 'dad');
    expect(screen.getByText('להחליף נורה')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'להחליף נורה' }));
    expect(screen.getByText('עריכת משימה')).toBeTruthy();
    expect(screen.getByText('התראה לטלפון של אבא ביום ה׳ 10.12 ב-17:30.')).toBeTruthy();
    expect(screen.getByText('מחיקת המשימה')).toBeTruthy();
  });
});
