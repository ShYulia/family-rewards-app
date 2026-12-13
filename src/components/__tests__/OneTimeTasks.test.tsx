import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import type { OneTimeTask, Task } from '@/lib/data';
import { israelDate } from '@/lib/dates';

const mockCreateOnce = jest.fn();
const mockCreateTask = jest.fn();

jest.mock('@/lib/data', () => ({
  useTasks: () => ({ data: [], loading: false, error: null }),
  createOneTimeTask: (...args: unknown[]) => mockCreateOnce(...args),
  createTask: (...args: unknown[]) => mockCreateTask(...args),
  changeTaskSchedule: jest.fn(),
  endTask: jest.fn(),
  updateTaskInfo: jest.fn(),
  updateOneTimeTask: jest.fn(),
  removeOneTimeTask: jest.fn(),
  useOneTimeTasks: () => ({ data: [], loading: false, error: null }),
  useSummary: () => ({ data: { paidThrough: '' }, loading: false, error: null }),
}));

// eslint-disable-next-line import/first
import { OneTimeTaskForm } from '../OneTimeTasks';
// eslint-disable-next-line import/first
import { TaskList } from '../TaskList';
// eslint-disable-next-line import/first
import { NewTaskSheet } from '../TaskManager';

const kids = [{ id: 'naomi', name: 'נעמי', order: 1 }] as never[];

beforeEach(() => {
  mockCreateOnce.mockReset();
  mockCreateTask.mockReset();
});

describe('adding a task: one-time is the default (D94)', () => {
  it('opens on "משימה חד-פעמית" with today selected; saving creates an unpaid one-time task for today', async () => {
    await render(<NewTaskSheet visible familyId="f" childId="naomi" kids={kids} uid="mom" onClose={() => undefined} />);
    expect(screen.getByRole('tab', { name: 'משימה חד-פעמית', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'היום', selected: true })).toBeTruthy();
    expect(screen.getByText(/לא משפיעה על דמי הכיס/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('שם המשימה'), 'להחזיר ספר לספרייה');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreateOnce).toHaveBeenCalledWith('f', 'naomi', 'mom', { title: 'להחזיר ספר לספרייה', date: israelDate(), reminderTime: null });
    expect(mockCreateTask).not.toHaveBeenCalled();
  });

  it('a one-time task can have a reminder time', async () => {
    await render(<NewTaskSheet visible familyId="f" childId="naomi" kids={kids} uid="mom" onClose={() => undefined} />);
    await fireEvent.changeText(screen.getByLabelText('שם המשימה'), 'להכין תיק');
    await fireEvent.press(screen.getByRole('tab', { name: 'עם תזכורת' }));
    expect(screen.getByText(/ושוב בכל יום עד שהמשימה מסומנת כבוצעה/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('שעה, למשל 19:30'), '17:00');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreateOnce).toHaveBeenCalledWith('f', 'naomi', 'mom', { title: 'להכין תיק', date: israelDate(), reminderTime: '17:00' });
  });

  it('"משימה קבועה" switches to the recurring chore editor (weekdays, starts tomorrow)', async () => {
    await render(<NewTaskSheet visible familyId="f" childId="naomi" kids={kids} uid="mom" onClose={() => undefined} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'משימה קבועה' }));
    expect(screen.getByText('משימה חדשה מתחילה ממחר.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('שם המשימה'), 'להאכיל את החתול');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(mockCreateTask).toHaveBeenCalledWith('f', 'naomi', expect.objectContaining({ title: 'להאכיל את החתול', days: [0, 1, 2, 3, 4] }), 0, 'mom');
    expect(mockCreateOnce).not.toHaveBeenCalled();
  });
});

const TODAY = '2026-12-16';
const chore = (id: string, title: string): Task => ({ id, childId: 'naomi', title, time: null, reminderTime: null, order: 0, days: [0, 1, 2, 3, 4], startDate: '2026-12-01', endDate: null });
const once = (id: string, extra: Partial<OneTimeTask> = {}): OneTimeTask => ({
  id,
  childId: 'naomi',
  title: id,
  date: TODAY,
  reminderTime: null,
  done: false,
  doneDate: null,
  doneBy: null,
  deleted: false,
  createdAt: null,
  pending: false,
  ...extra,
});

describe("today's list: chores keep their value, one-time tasks have none", () => {
  it('shows one-time tasks with the "חד-פעמית" label, "מ-…" when carried forward, and no ₪ amount', async () => {
    const onToggleOneTime = jest.fn();
    await render(
      <TaskList
        tasks={[chore('room', 'לסדר את החדר'), chore('living', 'לסדר את הסלון')]}
        date={TODAY}
        done={new Set()}
        excused={false}
        editable
        maxAgorot={2000}
        showTotal
        oneTime={[once('להכין תיק לטיול'), once('להחזיר ספר', { date: '2026-12-14', reminderTime: '17:00' })]}
        onToggleOneTime={onToggleOneTime}
      />,
    );
    expect(screen.getAllByText('2 ₪', { exact: false })).toHaveLength(2); // the two chores split 4 ₪
    expect(screen.getAllByText('חד-פעמית')).toHaveLength(2);
    expect(screen.getByText('מ-14.12')).toBeTruthy();
    expect(screen.getByText(/מתוך/)).toBeTruthy(); // the chores' day total is still shown
    await fireEvent.press(screen.getByRole('checkbox', { name: 'להחזיר ספר' }));
    expect(onToggleOneTime).toHaveBeenCalledWith(expect.objectContaining({ id: 'להחזיר ספר' }), true);
  });

  it('on a day without chores (e.g. Friday) one-time tasks still show, without a day total', async () => {
    await render(<TaskList tasks={[]} date="2026-12-18" done={new Set()} excused={false} editable={false} maxAgorot={2000} showTotal oneTime={[once('לארוז לשבת', { date: '2026-12-18' })]} />);
    expect(screen.getByText('לארוז לשבת')).toBeTruthy();
    expect(screen.getByText('עוד לא')).toBeTruthy();
    expect(screen.queryByText(/מתוך/)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull(); // the tablet only shows the status
  });
});

describe('removing a one-time task, done or not', () => {
  it('asks for confirmation, then removes it', async () => {
    const onRemove = jest.fn();
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await render(<OneTimeTaskForm task={once('להכין תיק')} childId="naomi" kids={kids} today={TODAY} onSave={jest.fn()} onRemove={onRemove} onClose={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'הסרת המשימה' }));
    expect(Alert.alert).toHaveBeenCalledWith('להסיר את "להכין תיק"?', expect.any(String), expect.any(Array));
    expect(onRemove).toHaveBeenCalled();
  });
});
