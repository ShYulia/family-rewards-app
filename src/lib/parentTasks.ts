/**
 * Parents' to-do list (D88, D89): pure helpers, no Firebase. Completely separate from the
 * children's chores, money, hearts, gardens and reminders.
 */
import { isTimeStr } from '@shared/week';
import { israelInstant } from './dates';

export interface ParentTask {
  id: string;
  assigneeUid: string;
  title: string;
  description: string | null;
  /** optional due date and time; a push reminder goes out 30 minutes before (D89) */
  dueAt: Date | null;
  done: boolean;
  doneBy: string | null;
  doneAt: Date | null;
  createdBy: string;
  createdAt: Date | null;
  deleted: boolean;
  /** the server sent the push reminder */
  notifiedAt: Date | null;
  pending: boolean;
}

/** May this person edit or delete the task? The Super Admin any; others only their own (rules agree). */
export function canManageParentTask(task: Pick<ParentTask, 'createdBy' | 'assigneeUid'>, uid: string, superAdmin: boolean): boolean {
  return superAdmin || (task.createdBy === uid && task.assigneeUid === uid);
}

/** May this person tick or untick it? The assignee or the Super Admin. */
export function canToggleParentTask(task: Pick<ParentTask, 'assigneeUid'>, uid: string, superAdmin: boolean): boolean {
  return superAdmin || task.assigneeUid === uid;
}

/** Past its due time and still open: shown highlighted, never removed (D89). */
export function isOverdue(task: Pick<ParentTask, 'done' | 'dueAt'>, now: Date = new Date()): boolean {
  return !task.done && task.dueAt !== null && task.dueAt.getTime() < now.getTime();
}

/**
 * Open tasks first: overdue and dated ones by due time, then undated ones newest first.
 * Completed tasks go to a separate history, most recently completed first. Deleted ones are hidden.
 */
export function groupParentTasks(tasks: readonly ParentTask[]): { open: ParentTask[]; done: ParentTask[] } {
  const visible = tasks.filter((t) => !t.deleted);
  const open = visible
    .filter((t) => !t.done)
    .sort((a, b) => {
      if (a.dueAt && b.dueAt) return a.dueAt.getTime() - b.dueAt.getTime();
      if (a.dueAt) return -1;
      if (b.dueAt) return 1;
      return (b.createdAt?.getTime() ?? Infinity) - (a.createdAt?.getTime() ?? Infinity);
    });
  const done = visible.filter((t) => t.done).sort((a, b) => (b.doneAt?.getTime() ?? Infinity) - (a.doneAt?.getTime() ?? Infinity));
  return { open, done };
}

export type DueInput = { date: string | null; time: string };

/** Checks the editor's fields. Returns the due instant (or null) or an error key. */
export function parseParentTaskInput(title: string, due: DueInput): { ok: true; dueAt: Date | null } | { ok: false; error: 'titleRequired' | 'timeRequired' | 'invalidTime' } {
  if (title.trim().length === 0) return { ok: false, error: 'titleRequired' };
  if (!due.date) return { ok: true, dueAt: null };
  const time = due.time.trim();
  if (!time) return { ok: false, error: 'timeRequired' };
  if (!isTimeStr(time)) return { ok: false, error: 'invalidTime' };
  return { ok: true, dueAt: israelInstant(due.date, time) };
}
