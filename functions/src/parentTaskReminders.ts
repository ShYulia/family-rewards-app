/**
 * Push reminders for parents' tasks through Google Cloud Tasks and FCM (D88–D90). Event-driven:
 * nothing runs unless a task changes or a planned notification is due.
 *
 *   task written  ─► scheduleParentTaskReminder ─► one Cloud Task at (due − the task's lead, D98)
 *   Cloud Task    ─► deliverParentTaskReminder   ─► checks, claims, sends to the assignee's phones
 *
 * The Cloud Tasks queue and FCM are behind small interfaces so the tests can replace them.
 */
import { FieldValue, Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { ONE_TIME_GRACE_MS, ONE_TIME_LEAD_MS, oneTimeDueMs, oneTimeReminderText } from './oneTimeTaskLogic.js';
import {
  AT_TIME_GRACE_MS,
  checkDelivery,
  LEAD_MS,
  leadFromReminderMinutes,
  planReminder,
  reminderText,
  type NotifyState,
  type TaskForReminder,
} from './parentTaskLogic.js';

export interface ReminderJob {
  familyId: string;
  taskId: string;
  notifyId: string;
  /** missing = a parent's task (D90); 'oneTime' = a child's one-time task (D95) */
  kind?: 'oneTime';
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
  /** the app's Android notification channel */
  channelId: string;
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
/** The tablets' reminder channel (the same one the local chore reminders use). */
export const CHILD_PUSH_CHANNEL_ID = 'tidy-reminders';

const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);

type FamilyRef = FirebaseFirestore.DocumentReference;

/**
 * What differs between the two kinds of reminders that share this pipeline: where the task lives,
 * when its reminder is due, who receives it, and what it says.
 */
interface ReminderKind {
  collection: 'parentTasks' | 'oneTimeTasks';
  jobKind: ReminderJob['kind'];
  /** when this task's reminder goes out: lead before its time, grace after it, and the lead older plans used */
  timing(d: DocumentData): { leadMs: number; graceMs: number; legacyLeadMs: number };
  toTask(d: DocumentData, notify: NotifyState | null, nowMs: number): TaskForReminder;
  /** the account ids whose registered devices receive it */
  recipients(familyRef: FamilyRef, d: DocumentData): Promise<string[]>;
  message(d: DocumentData, dueMs: number, nowMs: number, job: ReminderJob): PushMessage;
}

/**
 * Parents' tasks (D88–D90): one reminder before the due time, to the assignee's phones. The task's
 * `reminderMinutes` chooses how long before (D98): none, at the time, 10, 30 or 60 minutes, or a day;
 * missing = 30 minutes as before.
 */
const PARENT_TASK: ReminderKind = {
  collection: 'parentTasks',
  jobKind: undefined,
  timing: (d) => {
    const lead = leadFromReminderMinutes(d.reminderMinutes) ?? LEAD_MS;
    return { leadMs: lead, graceMs: lead === 0 ? AT_TIME_GRACE_MS : 0, legacyLeadMs: LEAD_MS };
  },
  toTask: (d) => ({
    open: d.done !== true && d.deletedAt == null,
    // "No reminder" plans nothing (and cancels one that was planned).
    dueMs: d.dueAt instanceof Timestamp && leadFromReminderMinutes(d.reminderMinutes) !== null ? d.dueAt.toMillis() : null,
    updatedMs: ms(d.updatedAt) || ms(d.createdAt),
  }),
  recipients: async (_familyRef, d) => [String(d.assigneeUid ?? '')],
  message: (d, dueMs, nowMs, job) => ({
    ...reminderText(String(d.title ?? ''), dueMs, nowMs, leadFromReminderMinutes(d.reminderMinutes) ?? LEAD_MS),
    channelId: PUSH_CHANNEL_ID,
    // Until the due time (after that the text is no longer true), and at least a few minutes, so a
    // reminder "at the time" (D98) still reaches a phone that is briefly offline.
    ttlMs: Math.max(dueMs - nowMs, AT_TIME_GRACE_MS),
    tag: `parent-task-${job.taskId}`,
    data: { kind: 'parentTask', familyId: job.familyId, taskId: job.taskId },
  }),
};

/**
 * Children's one-time tasks (D94, D95): at the reminder time on its date, then every next day at the
 * same time until it is done or removed, to the child's tablet(s).
 */
const ONE_TIME_TASK: ReminderKind = {
  collection: 'oneTimeTasks',
  jobKind: 'oneTime',
  timing: () => ({ leadMs: ONE_TIME_LEAD_MS, graceMs: ONE_TIME_GRACE_MS, legacyLeadMs: ONE_TIME_LEAD_MS }),
  toTask: (d, notify, nowMs) => {
    const lastSentDue = notify && notify.sentAtMs !== null ? notify.dueMs : null;
    return {
      open: d.done !== true && d.deletedAt == null,
      dueMs: oneTimeDueMs(d.date, d.reminderTime, lastSentDue, nowMs),
      updatedMs: ms(d.updatedAt) || ms(d.createdAt),
    };
  },
  recipients: async (familyRef, d) => {
    const members = await familyRef.collection('members').where('childId', '==', String(d.childId ?? '')).get();
    return members.docs.filter((m) => m.get('role') === 'child').map((m) => m.id);
  },
  message: (d, _dueMs, _nowMs, job) => ({
    ...oneTimeReminderText(String(d.title ?? '')),
    channelId: CHILD_PUSH_CHANNEL_ID,
    ttlMs: 12 * 60 * 60_000, // a tablet that is off for a while still gets it the same day
    tag: `one-time-${job.taskId}`,
    data: { kind: 'oneTimeTask', familyId: job.familyId, taskId: job.taskId },
  }),
};

const kindOf = (job: ReminderJob): ReminderKind => (job.kind === 'oneTime' ? ONE_TIME_TASK : PARENT_TASK);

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
    ...(typeof n.leadMs === 'number' ? { leadMs: n.leadMs } : {}),
  };
}

export type ScheduleResult = 'scheduled' | 'cancelled' | 'noop' | 'missing' | 'changed';

/**
 * A parent task was created or changed: make sure exactly the right notification is planned.
 * The Cloud Task is added first (idempotent id), then recorded on the task in a transaction; if the
 * task changed in between, the next trigger plans again and this Cloud Task is ignored when it fires.
 */
export function scheduleParentTaskReminder(db: Firestore, queue: ReminderQueue, familyId: string, taskId: string, nowMs = Date.now()) {
  return scheduleReminder(PARENT_TASK, db, queue, familyId, taskId, nowMs);
}

/** A child's one-time task was created, edited, done/undone or removed (D95). */
export function scheduleOneTimeTaskReminder(db: Firestore, queue: ReminderQueue, familyId: string, taskId: string, nowMs = Date.now()) {
  return scheduleReminder(ONE_TIME_TASK, db, queue, familyId, taskId, nowMs);
}

async function scheduleReminder(
  kind: ReminderKind,
  db: Firestore,
  queue: ReminderQueue,
  familyId: string,
  taskId: string,
  nowMs: number,
): Promise<ScheduleResult> {
  const ref = db.collection('families').doc(familyId).collection(kind.collection).doc(taskId);
  const planFor = (d: DocumentData, notifyRaw: unknown) => {
    const notify = toNotify(notifyRaw);
    const { leadMs, graceMs, legacyLeadMs } = kind.timing(d);
    return planReminder(familyId, taskId, kind.toTask(d, notify, nowMs), notify, nowMs, leadMs, graceMs, legacyLeadMs);
  };
  const first = await ref.get();
  if (!first.exists) return 'missing';
  const plan = planFor(first.data()!, first.get('notify'));
  if (plan.action === 'none') return 'noop';

  if (plan.action === 'schedule') {
    const job: ReminderJob = { familyId, taskId, notifyId: plan.next.id };
    if (kind.jobKind) job.kind = kind.jobKind;
    await queue.enqueue(job, plan.next.id, new Date(Math.max(nowMs, plan.next.sendAtMs)));
  }

  const committed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const again = planFor(snap.data()!, snap.get('notify'));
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
export function deliverParentTaskReminder(db: Firestore, push: PushSender, queue: ReminderQueue, job: ReminderJob, nowMs = Date.now()) {
  return deliverReminder(db, push, queue, job, nowMs);
}

/** Delivers either kind of reminder; the job says which (D95). */
export async function deliverReminder(
  db: Firestore,
  push: PushSender,
  queue: ReminderQueue,
  job: ReminderJob,
  nowMs = Date.now(),
): Promise<DeliveryResult> {
  const kind = kindOf(job);
  const familyRef = db.collection('families').doc(job.familyId);
  const ref = familyRef.collection(kind.collection).doc(job.taskId);

  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const notify = snap.exists ? toNotify(snap.get('notify')) : null;
    const task = snap.exists ? kind.toTask(snap.data()!, notify, nowMs) : null;
    const check = checkDelivery(task, notify, job.notifyId, nowMs, snap.exists ? kind.timing(snap.data()!).graceMs : 0);
    if (!check.ok) return { check, data: null };
    tx.update(ref, { 'notify.claimedAtMs': nowMs, 'notify.attempts': (notify?.attempts ?? 0) + 1 });
    return { check, data: snap.data()! };
  });

  if (!claim.check.ok) {
    if (claim.check.reason === 'busy') throw new RetryLater('another attempt is sending');
    if (claim.check.reason === 'relay') {
      // A far-ahead task: plan again now that we are within reach.
      await scheduleReminder(kind, db, queue, job.familyId, job.taskId, nowMs);
      return 'relayed';
    }
    return claim.check.reason;
  }

  const data = claim.data!;
  const recipients = (await kind.recipients(familyRef, data)).filter(Boolean);
  const devices =
    recipients.length > 0 ? await familyRef.collection('devices').where('uid', 'in', recipients.slice(0, 30)).get() : { docs: [] as FirebaseFirestore.QueryDocumentSnapshot[] };
  const tokens = devices.docs.map((d) => String(d.get('token') ?? d.id)).filter(Boolean);
  const release = () => ref.update({ 'notify.claimedAtMs': null });

  if (tokens.length === 0) {
    await release();
    await ref.update({ 'notify.lastError': 'no-device' });
    return 'no-device';
  }

  const dueMs = toNotify(data.notify)?.dueMs ?? nowMs;
  let result: PushResult;
  try {
    result = await push.send(tokens, kind.message(data, dueMs, nowMs, job));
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
