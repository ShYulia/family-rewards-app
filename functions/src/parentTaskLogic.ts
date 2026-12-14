/**
 * Pure rules for push reminders on parents' tasks (D88–D90). No Firebase imports.
 *
 * A parent task with a due time gets ONE push notification 30 minutes before it, delivered as a
 * single Google Cloud Task (no polling). Every planned notification has an id; the task document
 * stores the id of the one that is currently valid (`notify.id`), so an older Cloud Task that still
 * fires after a change is simply ignored.
 *
 * Delivery is at-least-once (D90): a notification may in rare cases arrive twice, but is never
 * dropped while the task is still open and its due time hasn't passed.
 */
import { createHash } from 'node:crypto';
import { addDays } from './logic/week.js';
import { israelClockOf } from './oneTimeTaskLogic.js';

/** Notify this long before the due time when the task doesn't choose (older tasks and app versions). */
export const LEAD_MS = 30 * 60_000;

/** The reminder choices a parent can make per task (D98), in minutes before the due time. */
export const REMINDER_MINUTES = [0, 10, 30, 60, 1440] as const;
/** A reminder "at the time" may still go out this long after it (Cloud Tasks retries). */
export const AT_TIME_GRACE_MS = 10 * 60_000;

/**
 * The task's `reminderMinutes` as a lead in ms, or null for "no reminder". A missing or unknown value
 * means the original 30 minutes, so older tasks keep behaving exactly as before (D98).
 */
export function leadFromReminderMinutes(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value === 'number' && (REMINDER_MINUTES as readonly number[]).includes(value)) return value * 60_000;
  return LEAD_MS;
}
/** Cloud Tasks can schedule at most 30 days ahead; stay safely below. */
export const MAX_DELAY_MS = 29 * 24 * 60 * 60_000;
/**
 * While one attempt is sending, others wait this long before they may take over. Longer than the
 * sending function's timeout (60 s), so an attempt that is still running is never overtaken.
 */
export const LEASE_MS = 2 * 60_000;

export interface TaskForReminder {
  /** not done and not deleted */
  open: boolean;
  dueMs: number | null;
  /** the task's `updatedAt`: part of the notification id, so every change gets a fresh id */
  updatedMs: number;
}

/** The server's record of the planned notification (`notify` on the task document). */
export interface NotifyState {
  id: string;
  dueMs: number;
  /** the planned send time (a relay: when to plan again) */
  sendAtMs: number;
  /** a placeholder for a due time more than ~29 days ahead: when it fires, plan again */
  relay: boolean;
  sentAtMs: number | null;
  claimedAtMs: number | null;
  attempts: number;
  /** the lead this was planned with (D98); missing on notifications planned before per-task leads */
  leadMs?: number;
}

export type ReminderPlan =
  | { action: 'none' }
  | { action: 'cancel'; cancelId: string | null }
  | { action: 'schedule'; next: NotifyState; cancelId: string | null };

/** Cloud Tasks ids must be well spread; a hash of everything that identifies this plan. */
export function notifyId(familyId: string, taskId: string, updatedMs: number, dueMs: number, sendAtMs: number): string {
  return createHash('sha256').update(`${familyId}/${taskId}/${updatedMs}/${dueMs}/${sendAtMs}`).digest('hex').slice(0, 40);
}

/**
 * What should happen to a task's notification now. Deterministic for the same inputs within a
 * minute or so, so a trigger that runs twice plans the same id.
 */
export function planReminder(
  familyId: string,
  taskId: string,
  task: TaskForReminder,
  notify: NotifyState | null,
  nowMs: number,
  /** notify this long before the due time (parents' tasks: 30 min; children's one-time tasks: 0) */
  leadMs: number = LEAD_MS,
  /** a reminder may still go out this long after its time (0 for parents' tasks) */
  graceMs = 0,
  /** the lead to assume for a planned notification that doesn't record one (planned before D98) */
  legacyLeadMs: number = leadMs,
): ReminderPlan {
  const wanted = task.open && task.dueMs !== null && task.dueMs + graceMs > nowMs ? task.dueMs : null;
  const pendingId = notify && notify.sentAtMs === null ? notify.id : null;

  if (wanted === null) {
    // Done, deleted, no due time, or already past: nothing more to send. A notification that was
    // already sent stays on record (so reopening the task before its time doesn't send it again).
    if (notify && notify.sentAtMs === null) return { action: 'cancel', cancelId: pendingId };
    if (notify && notify.sentAtMs !== null && notify.dueMs !== task.dueMs) return { action: 'cancel', cancelId: null };
    return { action: 'none' };
  }

  if (notify && notify.dueMs === wanted) {
    // Already sent for this due time: never again, even if the reminder choice changes afterwards.
    if (notify.sentAtMs !== null) return { action: 'none' };
    // Already planned for this due time — unless the reminder choice changed (D98), or it was a relay
    // whose time has come. (A minute of tolerance: Cloud Tasks may fire a moment early.)
    const sameLead = (notify.leadMs ?? legacyLeadMs) === leadMs;
    if (sameLead && !(notify.relay && nowMs >= notify.sendAtMs - 60_000)) return { action: 'none' };
  }

  const ideal = wanted - leadMs;
  let sendAtMs: number;
  let relay = false;
  if (ideal - nowMs > MAX_DELAY_MS) {
    // Too far for one Cloud Task: wake up on a fixed step before the ideal time and plan again.
    relay = true;
    // The step count is taken from (distance − 1 ms), so a relay that fires exactly on a step always
    // moves forward instead of planning itself again; the time stays within (now, now + MAX].
    sendAtMs = ideal - Math.floor((ideal - nowMs - 1) / MAX_DELAY_MS) * MAX_DELAY_MS;
  } else {
    // Less than the lead left: send right away (the id still uses the ideal time, so it's stable).
    sendAtMs = ideal;
  }
  const id = notifyId(familyId, taskId, task.updatedMs, wanted, sendAtMs);
  return {
    action: 'schedule',
    next: { id, dueMs: wanted, sendAtMs, relay, sentAtMs: null, claimedAtMs: null, attempts: 0, leadMs },
    cancelId: pendingId !== id ? pendingId : null,
  };
}

/**
 * The push text with the real remaining time: "בעוד 30 דקות — …", "בעוד שעה — …", "היום ב-18:00 — …",
 * "מחר ב-09:00 — …", "ב-23.12 ב-18:30 — …", or "עכשיו — …" for a reminder at the time itself (D98).
 */
export function reminderText(title: string, dueMs: number, nowMs: number, leadMs: number = LEAD_MS): { title: string; body: string } {
  const minutes = Math.max(1, Math.round((dueMs - nowMs) / 60_000));
  let when: string;
  // A reminder chosen "at the time" says so, even if Cloud Tasks delivers it a moment early or late.
  if (leadMs === 0 && minutes <= 5) when = 'עכשיו';
  else if (minutes === 1) when = 'בעוד דקה';
  else if (minutes < 55) when = `בעוד ${minutes} דקות`;
  else if (minutes <= 65) when = 'בעוד שעה';
  else {
    const due = israelClockOf(dueMs);
    const today = israelClockOf(nowMs).date;
    const day =
      due.date === today ? 'היום' : due.date === addDays(today, 1) ? 'מחר' : `ב-${due.date.slice(8, 10)}.${due.date.slice(5, 7)}`;
    when = `${day} ב-${due.time}`;
  }
  return { title: 'תזכורת', body: `תזכורת: ${when} — ${title}` };
}

export type DeliveryCheck =
  | { ok: false; reason: 'missing' | 'stale' | 'closed' | 'already-sent' | 'too-late' | 'relay' }
  | { ok: false; reason: 'busy' }
  | { ok: true };

/**
 * May this Cloud Task send now? `busy`: another attempt claimed it less than LEASE_MS ago, so this
 * one must fail and be retried later (never dropped). A claim older than that belongs to an attempt
 * that crashed or timed out; this attempt takes over (which can mean a duplicate — by design, D90).
 */
export function checkDelivery(task: TaskForReminder | null, notify: NotifyState | null, requestedId: string, nowMs: number, graceMs = 0): DeliveryCheck {
  if (!task) return { ok: false, reason: 'missing' };
  if (!notify || notify.id !== requestedId) return { ok: false, reason: 'stale' };
  if (!task.open) return { ok: false, reason: 'closed' };
  if (notify.sentAtMs !== null) return { ok: false, reason: 'already-sent' };
  if (notify.relay) return { ok: false, reason: 'relay' };
  if (task.dueMs === null || task.dueMs !== notify.dueMs) return { ok: false, reason: 'stale' };
  if (task.dueMs + graceMs <= nowMs) return { ok: false, reason: 'too-late' };
  if (notify.claimedAtMs !== null && nowMs - notify.claimedAtMs < LEASE_MS) return { ok: false, reason: 'busy' };
  return { ok: true };
}
