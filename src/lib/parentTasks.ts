/**
 * Parents' to-do list (D88, D89): pure helpers, no Firebase. Completely separate from the
 * children's chores, money, hearts, gardens and reminders.
 */
import { addDays, isTimeStr } from '@shared/week';
import { israelDate, israelInstant } from './dates';

/**
 * How long before the due time the push reminder goes out, in minutes (D98): at the time, 10, 30 or
 * 60 minutes, or a day before; `null` = no reminder. Tasks without a choice keep the original 30.
 */
export const REMINDER_CHOICES = [null, 0, 10, 30, 60, 1440] as const;
export type ReminderMinutes = Exclude<(typeof REMINDER_CHOICES)[number], null>;
export const DEFAULT_REMINDER: ReminderMinutes = 30;

/** Reads the stored field: a valid choice, `null` for none; missing or unknown = 30 minutes. */
export function toReminderMinutes(value: unknown): ReminderMinutes | null {
  if (value === null) return null;
  return (REMINDER_CHOICES as readonly unknown[]).includes(value) ? (value as ReminderMinutes) : DEFAULT_REMINDER;
}

/** When the reminder goes out, or null (no due time, or no reminder chosen). */
export function reminderInstant(task: Pick<ParentTask, 'dueAt' | 'reminderMinutes'>): Date | null {
  if (!task.dueAt || task.reminderMinutes === null) return null;
  return new Date(task.dueAt.getTime() - task.reminderMinutes * 60_000);
}

export interface ParentTask {
  id: string;
  assigneeUid: string;
  title: string;
  description: string | null;
  /** optional due date and time; a push reminder goes out before it (D89) */
  dueAt: Date | null;
  /** how long before (D98); null = no reminder */
  reminderMinutes: ReminderMinutes | null;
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

/**
 * May this person choose the reminder? Whoever may edit the task, and also the parent it is assigned
 * to, even when Mom created it (D98: Dad chooses his own reminder on Mom's tasks).
 */
export function canChooseReminder(task: Pick<ParentTask, 'createdBy' | 'assigneeUid'>, uid: string, superAdmin: boolean): boolean {
  return canManageParentTask(task, uid, superAdmin) || task.assigneeUid === uid;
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

export type PlannerSection = 'overdue' | 'today' | 'tomorrow' | 'later' | 'undated';
export const PLANNER_SECTIONS: readonly PlannerSection[] = ['overdue', 'today', 'tomorrow', 'later', 'undated'];

/**
 * The planner (D98): open tasks by date on the Israeli calendar — overdue, today, tomorrow, later,
 * without a date — each in due order, and the completed ones apart (shown collapsed). A task due
 * later today is "today"; one whose time has passed is "overdue", whatever its date.
 */
export function plannerSections(tasks: readonly ParentTask[], now: Date): { sections: Record<PlannerSection, ParentTask[]>; done: ParentTask[] } {
  const { open, done } = groupParentTasks(tasks);
  const today = israelDate(now);
  const tomorrow = addDays(today, 1);
  const sections: Record<PlannerSection, ParentTask[]> = { overdue: [], today: [], tomorrow: [], later: [], undated: [] };
  for (const task of open) {
    if (!task.dueAt) sections.undated.push(task);
    else if (isOverdue(task, now)) sections.overdue.push(task);
    else {
      const date = israelDate(task.dueAt);
      sections[date === today ? 'today' : date === tomorrow ? 'tomorrow' : 'later'].push(task);
    }
  }
  return { sections, done };
}

/** Who made it: the viewer's own tasks carry no label; others show who created them (D98). */
export function createdByOther(task: Pick<ParentTask, 'createdBy'>, viewerUid: string): boolean {
  return task.createdBy !== '' && task.createdBy !== viewerUid;
}
