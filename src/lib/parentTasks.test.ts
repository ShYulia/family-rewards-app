import { describe, expect, it } from '@jest/globals';
import { israelDate, israelInstant, israelTime } from './dates';
import { canManageParentTask, canToggleParentTask, groupParentTasks, isOverdue, parseParentTaskInput, type ParentTask } from './parentTasks';

const at = (iso: string) => new Date(iso);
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
