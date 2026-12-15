import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { computePayout, doneKey } from '@shared/week';
import type { MoneyEntry, Task, WeekEarnings as Earnings } from '@/lib/data';

jest.mock('@/lib/data', () => ({
  addMoneyEntry: jest.fn(),
  useMoneyEntries: () => ({ data: [], loading: false, error: null }),
  useSummary: () => ({ data: { moneyAgorot: 0, paidThrough: '' }, loading: false, error: null }),
  useWeekEarnings: jest.fn(),
}));

// eslint-disable-next-line import/first
import { entryText } from '../MoneyPanel';
// eslint-disable-next-line import/first
import { TaskList } from '../TaskList';
// eslint-disable-next-line import/first
import { WeekEarnings } from '../WeekEarnings';

const TODAY = '2026-12-15';
const chore = (id: string, title: string, order = 0): Task => ({ id, childId: 'arbel', title, time: null, reminderTime: null, order, days: [0, 1, 2, 3, 4], startDate: '2026-12-01', endDate: null });
const TWO = [chore('dishes', 'לפרוק את מדיח הכלים', 0), chore('playroom', 'לסדר את חדר המשחקים', 1)];
const tone = { text: '#5A3A1E', soft: '#8A6A4A', ring: '#B08850' };

describe('daily task cards without the daily total (D99)', () => {
  it('the tablet keeps each chore’s value and the green "+2 ₪", but no "הרווחת היום" line or bar', async () => {
    await render(<TaskList tasks={TWO} date={TODAY} done={new Set([doneKey(TODAY, 'playroom')])} excused={false} editable={false} large maxAgorot={2000} tone={tone} />);
    expect(screen.getByText('לפרוק את מדיח הכלים')).toBeTruthy();
    expect(screen.getAllByText(/2 ₪/)).toHaveLength(2); // "2 ₪" (still to do) and "+2 ₪" (done)
    expect(screen.getByText(/\+2 ₪/)).toBeTruthy();
    expect(screen.getByText('בוצע! 🌟')).toBeTruthy();
    expect(screen.queryByText(/הרווחת היום/)).toBeNull();
    expect(screen.queryByText(/מתוך/)).toBeNull();
  });

  it('the parents’ week list has no "היום: … מתוך …" line either', async () => {
    await render(<TaskList tasks={TWO} date={TODAY} done={new Set([doneKey(TODAY, 'dishes')])} excused={false} editable maxAgorot={2000} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.queryByText(/היום:/)).toBeNull();
    expect(screen.queryByText(/מתוך/)).toBeNull();
  });

  it('shows the day’s fixed values from the server when there are some', async () => {
    const plan = { value: 400, shares: { dishes: 300, playroom: 100 } };
    await render(
      <TaskList
        tasks={[...TWO, chore('new', 'משימה חדשה', 2)]}
        date={TODAY}
        done={new Set()}
        excused={false}
        editable
        maxAgorot={2000}
        plan={plan}
      />,
    );
    expect(screen.getByText(/^⁦3 ₪/)).toBeTruthy();
    expect(screen.getByText(/^⁦1 ₪/)).toBeTruthy();
    // A chore that isn't part of today's fixed division shows no amount today.
    expect(screen.queryAllByText(/₪/)).toHaveLength(2);
  });
});

describe('the weekly summary no longer promises a Friday transfer', () => {
  it('shows "הרווחת השבוע" without "יעבור ליתרה ביום שישי"', async () => {
    const result = computePayout({ tasks: TWO, done: new Set([doneKey('2026-12-14', 'dishes')]), excused: new Set(), start: '2026-12-13', end: '2026-12-17', maxAgorot: 2000 });
    const earnings: Earnings = { friday: '2026-12-18', start: '2026-12-13', end: '2026-12-17', result, maxAgorot: 2000, loading: false };
    await render(<WeekEarnings earnings={earnings} child large />);
    expect(screen.getByText('הרווחת השבוע')).toBeTruthy();
    expect(screen.queryByText(/שישי/)).toBeNull();
    expect(screen.queryByText(/יעבור/)).toBeNull();
  });
});

describe('money history lines (D99)', () => {
  const base: MoneyEntry = {
    id: 'x',
    childId: 'arbel',
    type: 'chore',
    amount: 200,
    delta: 200,
    note: 'לפרוק את מדיח הכלים',
    localDate: '2026-12-14',
    createdAt: new Date('2026-12-15T08:00:00Z'),
    createdBy: 'mom',
    status: 'applied',
    rejectReason: null,
    balanceAfter: 4450,
    periodStart: null,
    periodEnd: null,
    daysScheduled: null,
    daysCompleted: null,
    daysExcused: null,
    choresScheduled: null,
    choresDone: null,
    completed: null,
    expected: null,
    taskId: 'dishes',
    reversal: false,
    pending: false,
  };

  it('a credited chore: its name, and the day it belongs to', () => {
    expect(entryText(base, false)).toEqual({ title: 'לפרוק את מדיח הכלים', subtitle: 'משימה שבוצעה · עבור יום שני 14.12' });
  });

  it('a reversed chore says so', () => {
    expect(entryText({ ...base, delta: -200, reversal: true }, true).subtitle).toBe('ביטול סימון של משימה · עבור יום שני 14.12');
  });

  it('excused days and their reversal', () => {
    expect(entryText({ ...base, type: 'excused', note: null, taskId: null, delta: 400 }, false)).toEqual({ title: 'יום פטור', subtitle: 'עבור יום שני 14.12' });
    expect(entryText({ ...base, type: 'excused', note: null, taskId: null, delta: -400, reversal: true }, false).title).toBe('ביטול יום פטור');
  });

  it('the transition line and the old weekly payments keep their period', () => {
    expect(entryText({ ...base, type: 'transition', note: null, periodStart: '2026-12-13', periodEnd: '2026-12-15' }, false)).toEqual({
      title: 'הרווחים של השבוע עד עכשיו',
      subtitle: 'עבור המשימות של 13.12-15.12',
    });
    expect(entryText({ ...base, type: 'weekly', note: null, periodStart: '2026-12-06', periodEnd: '2026-12-10', daysScheduled: 5, choresScheduled: 10, choresDone: 8 }, false).title).toBe('תשלום שבועי');
  });
});
