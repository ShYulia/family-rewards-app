import { initializeApp } from 'firebase-admin/app';
import { getFunctions } from 'firebase-admin/functions';
import { getMessaging } from 'firebase-admin/messaging';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onTaskDispatched } from 'firebase-functions/v2/tasks';
import { applyHeart } from './applyHeart.js';
import { applyMoneyEntry } from './applyMoneyEntry.js';
import { applyPayout } from './applyPayout.js';
import { applyConsequence, applySadEvent } from './applySadEvent.js';
import { reconcileDay, runFridayLock, runNightlyCheck } from './instantCredit.js';
import {
  deliverReminder,
  RetryLater,
  scheduleOneTimeTaskReminder,
  scheduleParentTaskReminder,
  type PushSender,
  type ReminderJob,
  type ReminderQueue,
} from './parentTaskReminders.js';

initializeApp();

// Close to Israel, and kept tiny: one family never needs more than a couple of instances.
setGlobalOptions({ region: 'europe-west1', maxInstances: 2, memory: '256MiB' });

/**
 * Every trigger re-reads its document inside a transaction and records server markers, so
 * retries (enabled) and repeated deliveries never apply anything twice.
 */

/** Hearts → heart progress, lifetime total, automatic family choice at 20. */
export const onHeartWritten = onDocumentWritten(
  { document: 'families/{familyId}/hearts/{heartId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, heartId } = event.params;
    const result = await applyHeart(getFirestore(), familyId, heartId);
    if (result !== 'noop') logger.info('heart processed', { familyId, heartId, result });
  },
);

/** Behaviour reminders (stored as sadEvents) → the week's count and tablet-free days (D83–D86). */
export const onSadEventWritten = onDocumentWritten(
  { document: 'families/{familyId}/sadEvents/{eventId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, eventId } = event.params;
    const result = await applySadEvent(getFirestore(), familyId, eventId);
    if (result !== 'noop') logger.info('reminder processed', { familyId, eventId, result });
  },
);

/** A tablet-free day completed or cancelled by a parent → its reminders are cleared (fresh start, D86). */
export const onConsequenceWritten = onDocumentWritten(
  { document: 'families/{familyId}/consequences/{consequenceId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, consequenceId } = event.params;
    const result = await applyConsequence(getFirestore(), familyId, consequenceId);
    if (result !== 'noop') logger.info('consequence processed', { familyId, consequenceId, result });
  },
);

/** Purchases, bonuses and corrections → wallet balance (never below zero). */
export const onMoneyEntryWritten = onDocumentWritten(
  { document: 'families/{familyId}/moneyEntries/{entryId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, entryId } = event.params;
    const result = await applyMoneyEntry(getFirestore(), familyId, entryId);
    if (result !== 'noop') logger.info('money entry processed', { familyId, entryId, result });
  },
);

/**
 * Old weekly-pay requests (before D99). Nothing creates them any more; a request for days that are
 * credited instantly is marked 'superseded' and never paid.
 */
export const onPayoutWritten = onDocumentWritten(
  { document: 'families/{familyId}/weeklyPayouts/{payoutId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, payoutId } = event.params;
    const result = await applyPayout(getFirestore(), familyId, payoutId);
    if (result !== 'noop') logger.info('weekly payout processed', { familyId, payoutId, result });
  },
);

// ---------- Instant allowance credit (D99) ----------

/** The day a done mark or excused day belongs to (from the document after the change, or before it). */
function dayOf(event: { data?: { before: { data(): unknown }; after: { data(): unknown } } }): { childId: string; date: string } | null {
  const d = (event.data?.after.data() ?? event.data?.before.data()) as { childId?: unknown; date?: unknown } | undefined;
  return d && typeof d.childId === 'string' && typeof d.date === 'string' ? { childId: d.childId, date: d.date } : null;
}

/** A parent ticked or unticked a chore → that day's credit is brought up to date (credit or reversal). */
export const onTaskDoneWritten = onDocumentWritten(
  { document: 'families/{familyId}/taskDone/{docId}', retry: true },
  async (event) => {
    const day = dayOf(event);
    if (!day) return;
    const result = await reconcileDay(getFirestore(), event.params.familyId, day.childId, day.date);
    if (result === 'credited') logger.info('chore credit updated', { familyId: event.params.familyId, ...day });
  },
);

/** A parent excused or un-excused a day → the day is topped up to its full value, or back. */
export const onExcusedDayWritten = onDocumentWritten(
  { document: 'families/{familyId}/excusedDays/{docId}', retry: true },
  async (event) => {
    const day = dayOf(event);
    if (!day) return;
    const result = await reconcileDay(getFirestore(), event.params.familyId, day.childId, day.date);
    if (result === 'credited') logger.info('excused-day credit updated', { familyId: event.params.familyId, ...day });
  },
);

/**
 * Every night at 00:05 Israel time: fixes today's allocation for every child and re-checks the last
 * two weeks (a safety net; normally it finds nothing to change). Credits excused days as they arrive.
 */
export const nightlyAllowanceCheck = onSchedule(
  { schedule: '5 0 * * *', timeZone: 'Asia/Jerusalem', retryCount: 3 },
  async () => {
    const results = await runNightlyCheck(getFirestore());
    logger.info('nightly allowance check', { results });
  },
);

/** Every Friday at 06:00 Israel time: locks the week that ended. No payment (D99). */
export const fridayLock = onSchedule(
  { schedule: '0 6 * * 5', timeZone: 'Asia/Jerusalem', retryCount: 3 },
  async () => {
    const results = await runFridayLock(getFirestore());
    logger.info('friday lock', { results });
  },
);

// ---------- Parents' tasks: push reminder 30 minutes before the due time (D88–D90) ----------

const REGION = 'europe-west1';
const SEND_FUNCTION = 'sendParentTaskReminder';

/** The Cloud Tasks queue that Firebase creates for `sendParentTaskReminder` on deploy. */
const cloudTasksQueue: ReminderQueue = {
  async enqueue(job, id, at) {
    try {
      await getFunctions().taskQueue<ReminderJob>(`locations/${REGION}/functions/${SEND_FUNCTION}`).enqueue(job, { id, scheduleTime: at });
    } catch (err) {
      // The same id means this exact notification is already planned (e.g. the trigger ran twice).
      if ((err as { code?: string }).code !== 'functions/task-already-exists') throw err;
    }
  },
  async remove(id) {
    try {
      await getFunctions().taskQueue(`locations/${REGION}/functions/${SEND_FUNCTION}`).delete(id);
    } catch (err) {
      logger.warn('could not remove a planned reminder (it will be ignored when it fires)', { id, err: String(err) });
    }
  },
};

const INVALID_TOKEN = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument']);

/** FCM, high priority, on the message's channel ("parent-tasks" on phones, "tidy-reminders" on tablets). */
const fcmSender: PushSender = {
  async send(tokens, m) {
    const res = await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title: m.title, body: m.body },
      data: m.data,
      android: {
        priority: 'high',
        ttl: m.ttlMs,
        collapseKey: m.tag,
        notification: { channelId: m.channelId, tag: m.tag, defaultSound: true },
      },
    });
    const invalidTokens: string[] = [];
    let transientFailures = 0;
    res.responses.forEach((r, i) => {
      if (r.success) return;
      if (INVALID_TOKEN.has(r.error?.code ?? '')) invalidTokens.push(tokens[i]);
      else transientFailures++;
    });
    return { delivered: res.successCount, invalidTokens, transientFailures };
  },
};

/** A parent task was created, edited, done/undone or deleted → plan or cancel its notification. */
export const onParentTaskWritten = onDocumentWritten(
  { document: 'families/{familyId}/parentTasks/{taskId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, taskId } = event.params;
    const result = await scheduleParentTaskReminder(getFirestore(), cloudTasksQueue, familyId, taskId);
    if (result !== 'noop') logger.info('parent task reminder planned', { familyId, taskId, result });
  },
);

/** A child's one-time task was created, edited, done/undone or removed → plan or cancel its daily reminder (D95). */
export const onOneTimeTaskWritten = onDocumentWritten(
  { document: 'families/{familyId}/oneTimeTasks/{taskId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, taskId } = event.params;
    const result = await scheduleOneTimeTaskReminder(getFirestore(), cloudTasksQueue, familyId, taskId);
    if (result !== 'noop') logger.info('one-time task reminder planned', { familyId, taskId, result });
  },
);

/**
 * One Cloud Task per planned notification, for parents' tasks and children's one-time tasks alike
 * (the job's `kind` says which). A thrown error makes Cloud Tasks retry with backoff,
 * for up to 30 minutes (after that the due time has passed and a notification would be useless).
 * The 60 s timeout is shorter than the 2-minute claim (LEASE_MS), so a running attempt is never overtaken.
 */
export const sendParentTaskReminder = onTaskDispatched<ReminderJob>(
  {
    retryConfig: { maxAttempts: 15, minBackoffSeconds: 20, maxBackoffSeconds: 120, maxDoublings: 3, maxRetrySeconds: 1800 },
    rateLimits: { maxConcurrentDispatches: 5 },
    timeoutSeconds: 60,
  },
  async (req) => {
    const job = req.data;
    if (!job || typeof job.familyId !== 'string' || typeof job.taskId !== 'string' || typeof job.notifyId !== 'string') {
      logger.warn('ignored a malformed reminder job', { job });
      return;
    }
    try {
      const result = await deliverReminder(getFirestore(), fcmSender, cloudTasksQueue, job);
      logger.info(job.kind === 'oneTime' ? 'one-time task reminder' : 'parent task reminder', { ...job, result });
    } catch (err) {
      if (err instanceof RetryLater) logger.info('parent task reminder will be retried', { ...job, reason: err.message });
      else logger.error('parent task reminder failed; will be retried', { ...job, err: String(err) });
      throw err;
    }
  },
);
