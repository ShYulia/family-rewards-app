/**
 * Push reminders for parents' tasks through Google Cloud Tasks and FCM (D88–D90). Event-driven:
 * nothing runs unless a task changes or a planned notification is due.
 *
 *   task written  ─► scheduleParentTaskReminder ─► one Cloud Task at (due − 30 min)
 *   Cloud Task    ─► deliverParentTaskReminder   ─► checks, claims, sends to the assignee's phones
 *
 * The Cloud Tasks queue and FCM are behind small interfaces so the tests can replace them.
 */
import { FieldValue, Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { checkDelivery, planReminder, reminderText, type NotifyState, type TaskForReminder } from './parentTaskLogic.js';

export interface ReminderJob {
  familyId: string;
  taskId: string;
  notifyId: string;
}

export interface ReminderQueue {
  /** Adds a Cloud Task with this id; an id that already exists counts as success. */
  enqueue(job: ReminderJob, id: string, at: Date): Promise<void>;
  /** Best effort: removes a planned Cloud Task (an unknown id is fine). */
  remove(id: string): Promise<void>;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Android drops the message after this long (it would no longer be true). */
  ttlMs: number;
  /** Same tag = a second delivery replaces the first on the phone instead of adding a new one. */
  tag: string;
  data: Record<string, string>;
}

export interface PushResult {
  delivered: number;
  /** tokens FCM says no longer exist: removed from `devices` */
  invalidTokens: string[];
  /** failures that may work on a retry (network, quota, FCM unavailable) */
  transientFailures: number;
}

export interface PushSender {
  send(tokens: string[], message: PushMessage): Promise<PushResult>;
}

export const PUSH_CHANNEL_ID = 'parent-tasks';

const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);

function toTask(d: DocumentData): TaskForReminder {
  return {
    open: d.done !== true && d.deletedAt == null,
    dueMs: d.dueAt instanceof Timestamp ? d.dueAt.toMillis() : null,
    updatedMs: ms(d.updatedAt) || ms(d.createdAt),
  };
}

function toNotify(v: unknown): NotifyState | null {
  if (!v || typeof v !== 'object') return null;
  const n = v as Record<string, unknown>;
  if (typeof n.id !== 'string' || typeof n.dueMs !== 'number' || typeof n.sendAtMs !== 'number') return null;
  return {
    id: n.id,
    dueMs: n.dueMs,
    sendAtMs: n.sendAtMs,
    relay: n.relay === true,
    sentAtMs: typeof n.sentAtMs === 'number' ? n.sentAtMs : null,
    claimedAtMs: typeof n.claimedAtMs === 'number' ? n.claimedAtMs : null,
    attempts: typeof n.attempts === 'number' ? n.attempts : 0,
  };
}

export type ScheduleResult = 'scheduled' | 'cancelled' | 'noop' | 'missing' | 'changed';

/**
 * A parent task was created or changed: make sure exactly the right notification is planned.
 * The Cloud Task is added first (idempotent id), then recorded on the task in a transaction; if the
 * task changed in between, the next trigger plans again and this Cloud Task is ignored when it fires.
 */
export async function scheduleParentTaskReminder(
  db: Firestore,
  queue: ReminderQueue,
  familyId: string,
  taskId: string,
  nowMs = Date.now(),
): Promise<ScheduleResult> {
  const ref = db.collection('families').doc(familyId).collection('parentTasks').doc(taskId);
  const first = await ref.get();
  if (!first.exists) return 'missing';
  const plan = planReminder(familyId, taskId, toTask(first.data()!), toNotify(first.get('notify')), nowMs);
  if (plan.action === 'none') return 'noop';

  if (plan.action === 'schedule') {
    await queue.enqueue({ familyId, taskId, notifyId: plan.next.id }, plan.next.id, new Date(Math.max(nowMs, plan.next.sendAtMs)));
  }

  const committed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const again = planReminder(familyId, taskId, toTask(snap.data()!), toNotify(snap.get('notify')), nowMs);
    const same =
      again.action === plan.action && (again.action !== 'schedule' || (plan.action === 'schedule' && again.next.id === plan.next.id));
    if (!same) return false;
    tx.update(ref, { notify: plan.action === 'schedule' ? plan.next : null });
    return true;
  });
  if (!committed) return 'changed';

  if (plan.cancelId) await queue.remove(plan.cancelId).catch(() => undefined);
  return plan.action === 'schedule' ? 'scheduled' : 'cancelled';
}

export type DeliveryResult =
  | 'sent'
  | 'missing'
  | 'stale'
  | 'closed'
  | 'already-sent'
  | 'too-late'
  | 'no-device'
  | 'relayed';

/** Thrown so that Cloud Tasks retries later: the notification is never dropped for these. */
export class RetryLater extends Error {
  constructor(reason: string) {
    super(`retry later: ${reason}`);
    this.name = 'RetryLater';
  }
}

/**
 * A planned notification is due. Sends it to the assignee's phones only if the task is still open,
 * this is still the valid notification, its due time hasn't passed and it wasn't sent yet.
 *
 * At-least-once (D90):
 *   1. In a transaction: check, and claim it (`claimedAtMs`). A claim younger than LEASE_MS means
 *      another attempt is sending right now → RetryLater (Cloud Tasks tries again after a pause).
 *   2. Send through FCM.
 *   3. Success → mark `sentAtMs` (later attempts stop). Temporary failure → release the claim and
 *      RetryLater. If this attempt crashes between 2 and 3, the claim expires after LEASE_MS and the
 *      next retry sends again: a possible duplicate, never a lost reminder. Android shows the
 *      duplicate in place of the first (same tag), so it doesn't pile up.
 */
export async function deliverParentTaskReminder(
  db: Firestore,
  push: PushSender,
  queue: ReminderQueue,
  job: ReminderJob,
  nowMs = Date.now(),
): Promise<DeliveryResult> {
  const familyRef = db.collection('families').doc(job.familyId);
  const ref = familyRef.collection('parentTasks').doc(job.taskId);

  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const task = snap.exists ? toTask(snap.data()!) : null;
    const notify = snap.exists ? toNotify(snap.get('notify')) : null;
    const check = checkDelivery(task, notify, job.notifyId, nowMs);
    if (!check.ok) return { check, data: null };
    tx.update(ref, { 'notify.claimedAtMs': nowMs, 'notify.attempts': (notify?.attempts ?? 0) + 1 });
    return { check, data: snap.data()! };
  });

  if (!claim.check.ok) {
    if (claim.check.reason === 'busy') throw new RetryLater('another attempt is sending');
    if (claim.check.reason === 'relay') {
      // A far-ahead task: plan again now that we are within reach.
      await scheduleParentTaskReminder(db, queue, job.familyId, job.taskId, nowMs);
      return 'relayed';
    }
    return claim.check.reason;
  }

  const data = claim.data!;
  const assignee = String(data.assigneeUid ?? '');
  const devices = await familyRef.collection('devices').where('uid', '==', assignee).get();
  const tokens = devices.docs.map((d) => String(d.get('token') ?? d.id)).filter(Boolean);
  const release = () => ref.update({ 'notify.claimedAtMs': null });

  if (tokens.length === 0) {
    await release();
    await ref.update({ 'notify.lastError': 'no-device' });
    return 'no-device';
  }

  const dueMs = (data.dueAt as Timestamp).toMillis();
  const text = reminderText(String(data.title ?? ''), dueMs, nowMs);
  let result: PushResult;
  try {
    result = await push.send(tokens, {
      ...text,
      ttlMs: Math.max(1_000, dueMs - nowMs),
      tag: `parent-task-${job.taskId}`,
      data: { kind: 'parentTask', familyId: job.familyId, taskId: job.taskId },
    });
  } catch (err) {
    await release();
    throw new RetryLater(`send failed: ${(err as Error).message}`);
  }

  if (result.invalidTokens.length > 0) {
    const batch = db.batch();
    for (const d of devices.docs) if (result.invalidTokens.includes(String(d.get('token') ?? d.id))) batch.delete(d.ref);
    await batch.commit();
  }

  if (result.delivered > 0) {
    // If this write fails, the error makes Cloud Tasks retry; after the lease the reminder is sent again.
    await ref.update({ 'notify.sentAtMs': nowMs, 'notify.claimedAtMs': null, 'notify.lastError': null, notifiedAt: FieldValue.serverTimestamp() });
    return 'sent';
  }
  await release();
  if (result.transientFailures > 0) throw new RetryLater('FCM temporarily failed');
  await ref.update({ 'notify.lastError': 'no-device' });
  return 'no-device';
}
