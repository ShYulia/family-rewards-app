import { describe, expect, it } from '@jest/globals';
import { israelDate, israelInstant, israelTime } from './dates';
import {
  canChooseReminder,
  canManageParentTask,
  canToggleParentTask,
  createdByOther,
  groupParentTasks,
  isOverdue,
  parseParentTaskInput,
  plannerSections,
  reminderInstant,
  toReminderMinutes,
  type ParentTask,
} from './parentTasks';

const at = (iso: string) => new Date(iso);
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
  createdAt: at('2026-12-01T08:00:00Z'),
  deleted: false,
  notifiedAt: null,
  pending: false,
  ...extra,
});

describe('israelInstant', () => {
  it('reads an Israel wall-clock time in winter and summer', () => {
    expect(israelInstant('2026-12-09', '16:00').toISOString()).toBe('2026-12-09T14:00:00.000Z');
    expect(israelInstant('2026-07-01', '16:00').toISOString()).toBe('2026-07-01T13:00:00.000Z');
    for (const [d, tm] of [['2026-03-27', '01:30'], ['2026-03-27', '03:30'], ['2026-10-25', '00:30'], ['2026-10-25', '03:00']]) {
      const i = israelInstant(d, tm);
      expect([israelDate(i), israelTime(i)]).toEqual([d, tm]);
    }
  });
});

describe('who may do what (matches the security rules)', () => {
  it('Mom (Super Admin) manages every task; Dad only his own; both may tick Dad’s tasks', () => {
    const moms = task('a');
    const dads = task('b', { createdBy: 'dad' });
    expect(canManageParentTask(moms, 'mom', true)).toBe(true);
    expect(canManageParentTask(dads, 'mom', true)).toBe(true);
    expect(canManageParentTask(moms, 'dad', false)).toBe(false);
    expect(canManageParentTask(dads, 'dad', false)).toBe(true);
    expect(canToggleParentTask(moms, 'dad', false)).toBe(true);
    expect(canToggleParentTask(moms, 'mom', true)).toBe(true);
    expect(canToggleParentTask(moms, 'someone', false)).toBe(false);
  });
});

describe('grouping and overdue', () => {
  const now = at('2026-12-09T14:30:00Z');
  it('overdue = open and past its time; never for done or undated tasks', () => {
    expect(isOverdue(task('x', { dueAt: at('2026-12-09T14:00:00Z') }), now)).toBe(true);
    expect(isOverdue(task('x', { dueAt: at('2026-12-09T15:00:00Z') }), now)).toBe(false);
    expect(isOverdue(task('x', { dueAt: at('2026-12-09T14:00:00Z'), done: true }), now)).toBe(false);
    expect(isOverdue(task('x'), now)).toBe(false);
  });

  it('open: dated by time (overdue first), then undated newest first; done: separate history; deleted hidden', () => {
    const tasks = [
      task('undated-old', { createdAt: at('2026-12-01T08:00:00Z') }),
      task('later', { dueAt: at('2026-12-10T08:00:00Z') }),
      task('overdue', { dueAt: at('2026-12-08T08:00:00Z') }),
      task('undated-new', { createdAt: at('2026-12-05T08:00:00Z') }),
      task('done-1', { done: true, doneAt: at('2026-12-07T08:00:00Z') }),
      task('done-2', { done: true, doneAt: at('2026-12-08T08:00:00Z') }),
      task('gone', { deleted: true }),
    ];
    const { open, done } = groupParentTasks(tasks);
    expect(open.map((x) => x.id)).toEqual(['overdue', 'later', 'undated-new', 'undated-old']);
    expect(done.map((x) => x.id)).toEqual(['done-2', 'done-1']);
  });
});

describe('parseParentTaskInput', () => {
  it('title required; date optional; a date needs a valid time', () => {
    expect(parseParentTaskInput('  ', { date: null, time: '' })).toEqual({ ok: false, error: 'titleRequired' });
    expect(parseParentTaskInput('לקנות חלב', { date: null, time: '' })).toEqual({ ok: true, dueAt: null });
    expect(parseParentTaskInput('x', { date: '2026-12-09', time: '' })).toEqual({ ok: false, error: 'timeRequired' });
    expect(parseParentTaskInput('x', { date: '2026-12-09', time: '25:00' })).toEqual({ ok: false, error: 'invalidTime' });
    expect(parseParentTaskInput('לאסוף את הילדות', { date: '2026-12-09', time: '16:00' })).toEqual({ ok: true, dueAt: at('2026-12-09T14:00:00Z') });
  });
});

describe('reminder choice (D98)', () => {
  it('reads the stored value: the choices, null = none, missing or unknown = 30 minutes', () => {
    expect([0, 10, 30, 60, 1440].map(toReminderMinutes)).toEqual([0, 10, 30, 60, 1440]);
    expect(toReminderMinutes(null)).toBeNull();
    expect(toReminderMinutes(undefined)).toBe(30);
    expect(toReminderMinutes(15)).toBe(30);
  });

  it('when it goes out', () => {
    const dueAt = at('2026-12-15T07:00:00Z');
    expect(reminderInstant({ dueAt, reminderMinutes: 1440 })?.toISOString()).toBe('2026-12-14T07:00:00.000Z');
    expect(reminderInstant({ dueAt, reminderMinutes: 0 })?.toISOString()).toBe('2026-12-15T07:00:00.000Z');
    expect(reminderInstant({ dueAt, reminderMinutes: null })).toBeNull();
    expect(reminderInstant({ dueAt: null, reminderMinutes: 30 })).toBeNull();
  });

  it('Dad chooses his own reminder on Mom\'s task, though he cannot edit it; never on Mom\'s own', () => {
    const fromMom = { createdBy: 'mom', assigneeUid: 'dad' };
    expect(canManageParentTask(fromMom, 'dad', false)).toBe(false);
    expect(canChooseReminder(fromMom, 'dad', false)).toBe(true);
    expect(canChooseReminder({ createdBy: 'dad', assigneeUid: 'dad' }, 'dad', false)).toBe(true);
    expect(canChooseReminder({ createdBy: 'mom', assigneeUid: 'mom' }, 'dad', false)).toBe(false);
    expect(canChooseReminder({ createdBy: 'mom', assigneeUid: 'mom' }, 'mom', true)).toBe(true);
    expect(canChooseReminder({ createdBy: 'dad', assigneeUid: 'dad' }, 'mom', true)).toBe(true);
  });

  it('the creator label shows only when someone else created the task', () => {
    expect(createdByOther({ createdBy: 'mom' }, 'dad')).toBe(true);
    expect(createdByOther({ createdBy: 'dad' }, 'dad')).toBe(false);
    expect(createdByOther({ createdBy: '' }, 'dad')).toBe(false);
  });
});

describe('plannerSections (D98)', () => {
  // 14.12.2026 10:00 in Israel (UTC+2).
  const now = at('2026-12-14T08:00:00Z');
  it('groups open tasks by Israeli date, each in due order; completed ones apart', () => {
    const tasks = [
      task('late-yesterday', { dueAt: at('2026-12-13T16:00:00Z') }),
      task('late-today', { dueAt: at('2026-12-14T07:00:00Z') }),
      task('today-evening', { dueAt: at('2026-12-14T17:00:00Z') }),
      task('today-noon', { dueAt: at('2026-12-14T10:00:00Z') }),
      task('today-23h', { dueAt: at('2026-12-14T21:30:00Z') }), // 23:30 Israel, still today
      task('tomorrow-00h', { dueAt: at('2026-12-14T22:30:00Z') }), // 00:30 Israel on the 15th
      task('next-week', { dueAt: at('2026-12-21T07:00:00Z') }),
      task('no-date', { createdAt: at('2026-12-02T08:00:00Z') }),
      task('done', { dueAt: at('2026-12-14T09:00:00Z'), done: true, doneAt: at('2026-12-14T07:30:00Z') }),
      task('gone', { deleted: true }),
    ];
    const { sections, done } = plannerSections(tasks, now);
    const ids = (list: ParentTask[]) => list.map((x) => x.id);
    expect(ids(sections.overdue)).toEqual(['late-yesterday', 'late-today']);
    expect(ids(sections.today)).toEqual(['today-noon', 'today-evening', 'today-23h']);
    expect(ids(sections.tomorrow)).toEqual(['tomorrow-00h']);
    expect(ids(sections.later)).toEqual(['next-week']);
    expect(ids(sections.undated)).toEqual(['no-date']);
    expect(ids(done)).toEqual(['done']);
  });

  it('a done task is never overdue', () => {
    const { sections, done } = plannerSections([task('x', { dueAt: at('2026-12-01T08:00:00Z'), done: true })], now);
    expect(sections.overdue).toEqual([]);
    expect(done).toHaveLength(1);
  });
});
