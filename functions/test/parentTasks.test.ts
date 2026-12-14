/**
 * Push reminders for parents' tasks (D88–D90) against the Firestore emulator. Cloud Tasks and FCM
 * are replaced by fakes that record what would have been scheduled and sent.
 */
import { randomUUID } from 'node:crypto';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { Timestamp, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LEASE_MS } from '../src/parentTaskLogic.js';
import {
  deliverParentTaskReminder,
  RetryLater,
  scheduleParentTaskReminder,
  type PushMessage,
  type PushResult,
  type PushSender,
  type ReminderJob,
  type ReminderQueue,
} from '../src/parentTaskReminders.js';

const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 8, 12, 0);

let db: Firestore;
let fid: string;
const F = () => `families/${fid}`;

/** Records Cloud Tasks; refuses a reused id like the real queue. */
class FakeQueue implements ReminderQueue {
  tasks = new Map<string, { job: ReminderJob; at: Date }>();
  used = new Set<string>();
  removed: string[] = [];
  enqueueCalls = 0;
  async enqueue(job: ReminderJob, id: string, at: Date) {
    this.enqueueCalls++;
    if (this.used.has(id)) return; // "already exists" counts as success
    this.used.add(id);
    this.tasks.set(id, { job, at });
  }
  async remove(id: string) {
    this.removed.push(id);
    this.tasks.delete(id);
  }
  only() {
    expect(this.tasks.size).toBe(1);
    return [...this.tasks.entries()][0];
  }
}

class FakePush implements PushSender {
  sent: { tokens: string[]; message: PushMessage }[] = [];
  next: (tokens: string[]) => PushResult | Promise<PushResult> = (tokens) => ({ delivered: tokens.length, invalidTokens: [], transientFailures: 0 });
  async send(tokens: string[], message: PushMessage) {
    this.sent.push({ tokens, message });
    return this.next(tokens);
  }
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with the Firestore emulator: npm test');
  db = getFirestore(initializeApp({ projectId: 'demo-family-rewards-parent-tasks-server' }, 'parent-tasks-test'));
});

afterAll(async () => {
  await Promise.all(getApps().map((a) => deleteApp(a)));
});

let queue: FakeQueue;
let push: FakePush;

beforeEach(async () => {
  fid = `fam-${randomUUID().slice(0, 8)}`;
  queue = new FakeQueue();
  push = new FakePush();
  await db.doc(`${F()}/devices/dad-phone-token`).set({ uid: 'dad', token: 'dad-phone-token', platform: 'android', updatedAt: Timestamp.now() });
  await db.doc(`${F()}/devices/mom-phone-token`).set({ uid: 'mom', token: 'mom-phone-token', platform: 'android', updatedAt: Timestamp.now() });
});

async function addTask(dueMs: number | null, extra: Record<string, unknown> = {}) {
  const id = randomUUID();
  await db.doc(`${F()}/parentTasks/${id}`).set({
    assigneeUid: 'dad',
    title: 'לאסוף את הילדות',
    description: null,
    dueAt: dueMs === null ? null : Timestamp.fromMillis(dueMs),
    done: false,
    createdBy: 'mom',
    createdAt: Timestamp.fromMillis(NOW - MIN),
    updatedBy: 'mom',
    updatedAt: Timestamp.fromMillis(NOW - MIN),
    ...extra,
  });
  return id;
}

async function change(id: string, data: Record<string, unknown>, atMs: number) {
  await db.doc(`${F()}/parentTasks/${id}`).update({ ...data, updatedAt: Timestamp.fromMillis(atMs) });
}

const schedule = (id: string, now = NOW) => scheduleParentTaskReminder(db, queue, fid, id, now);
const deliver = (job: ReminderJob, now: number) => deliverParentTaskReminder(db, push, queue, job, now);
const notifyOf = async (id: string) => (await db.doc(`${F()}/parentTasks/${id}`).get()).get('notify');

describe('scheduling: event-driven, one Cloud Task per notification (D89)', () => {
  it('a new task with a due time plans one Cloud Task 30 minutes before, recorded on the task', async () => {
    const id = await addTask(NOW + 120 * MIN);
    expect(await schedule(id)).toBe('scheduled');
    const [cloudId, { job, at }] = queue.only();
    expect(at.getTime()).toBe(NOW + 90 * MIN);
    expect(job).toEqual({ familyId: fid, taskId: id, notifyId: cloudId });
    expect(await notifyOf(id)).toMatchObject({ id: cloudId, sendAtMs: NOW + 90 * MIN, sentAtMs: null });
  });

  it('a task without a due time never plans anything', async () => {
    const id = await addTask(null);
    expect(await schedule(id)).toBe('noop');
    expect(queue.enqueueCalls).toBe(0);
  });

  it('running again (trigger retry, or the trigger for its own notify write) plans nothing new', async () => {
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    expect(await schedule(id, NOW + 5_000)).toBe('noop');
    expect(queue.tasks.size).toBe(1);
  });

  it('a title edit keeps the planned notification', async () => {
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    const before = await notifyOf(id);
    await change(id, { title: 'לאסוף את ארבל ונעמי' }, NOW + MIN);
    expect(await schedule(id, NOW + MIN)).toBe('noop');
    expect(await notifyOf(id)).toEqual(before);
  });

  it('changing the due time plans a new notification and cancels the old one; the old one is ignored if it still fires', async () => {
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    const [oldId, old] = queue.only();
    await change(id, { dueAt: Timestamp.fromMillis(NOW + 300 * MIN) }, NOW + MIN);
    expect(await schedule(id, NOW + MIN)).toBe('scheduled');
    expect(queue.removed).toEqual([oldId]);
    const [newId, fresh] = queue.only();
    expect(fresh.at.getTime()).toBe(NOW + 270 * MIN);
    // Even if the removal had failed and the old Cloud Task fired, it sends nothing.
    expect(await deliver(old.job, NOW + 90 * MIN)).toBe('stale');
    expect(push.sent).toHaveLength(0);
    expect(await deliver(fresh.job, NOW + 270 * MIN)).toBe('sent');
    expect(newId).not.toBe(oldId);
  });

  it('due time changed and then changed back still gets a fresh Cloud Task id', async () => {
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    const first = queue.only()[0];
    await change(id, { dueAt: Timestamp.fromMillis(NOW + 200 * MIN) }, NOW + MIN);
    await schedule(id, NOW + MIN);
    await change(id, { dueAt: Timestamp.fromMillis(NOW + 120 * MIN) }, NOW + 2 * MIN);
    expect(await schedule(id, NOW + 2 * MIN)).toBe('scheduled');
    expect(queue.only()[0]).not.toBe(first);
  });

  it('completing or deleting the task cancels its notification', async () => {
    for (const closing of [{ done: true, doneBy: 'dad', doneAt: Timestamp.fromMillis(NOW) }, { deletedAt: Timestamp.fromMillis(NOW), deletedBy: 'mom' }]) {
      queue = new FakeQueue();
      const id = await addTask(NOW + 120 * MIN);
      await schedule(id);
      const [cloudId, { job }] = queue.only();
      await change(id, closing, NOW + MIN);
      expect(await schedule(id, NOW + MIN)).toBe('cancelled');
      expect(queue.removed).toEqual([cloudId]);
      expect(await notifyOf(id)).toBeNull();
      expect(await deliver(job, NOW + 90 * MIN)).toBe('stale');
    }
    expect(push.sent).toHaveLength(0);
  });

  it('removing the due time cancels; adding one later plans again', async () => {
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    await change(id, { dueAt: null }, NOW + MIN);
    expect(await schedule(id, NOW + MIN)).toBe('cancelled');
    await change(id, { dueAt: Timestamp.fromMillis(NOW + 60 * MIN) }, NOW + 2 * MIN);
    expect(await schedule(id, NOW + 2 * MIN)).toBe('scheduled');
  });

  it('created less than 30 minutes before its time: sent right away with the real remaining time', async () => {
    const id = await addTask(NOW + 12 * MIN);
    await schedule(id);
    const [, { job, at }] = queue.only();
    expect(at.getTime()).toBe(NOW);
    expect(await deliver(job, NOW + 5_000)).toBe('sent');
    expect(push.sent[0].message.body).toBe('תזכורת: בעוד 12 דקות — לאסוף את הילדות');
  });

  it('created after its time already passed: no notification', async () => {
    const id = await addTask(NOW - 5 * MIN);
    expect(await schedule(id)).toBe('noop');
  });

  it('a task more than a month ahead uses a relay that plans the real notification when it fires', async () => {
    const due = NOW + 45 * 24 * 60 * MIN;
    const id = await addTask(due);
    await schedule(id);
    const [relayId, relay] = queue.only();
    expect((await notifyOf(id)).relay).toBe(true);
    expect(await deliver(relay.job, relay.at.getTime())).toBe('relayed');
    expect(push.sent).toHaveLength(0);
    expect(queue.removed).toContain(relayId); // the fired relay is tidied up
    const [, real0] = queue.only();
    const real = ['', real0] as const;
    expect(real[1].at.getTime()).toBe(due - 30 * MIN);
    expect(await deliver(real[1].job, due - 30 * MIN)).toBe('sent');
  });
});

describe('delivery: at-least-once, duplicates kept to a minimum (D90)', () => {
  async function planned(dueMs = NOW + 120 * MIN) {
    const id = await addTask(dueMs);
    await schedule(id);
    return { id, job: queue.only()[1].job };
  }

  it('sends once to the assignee’s phones only (never Mom’s), then never again', async () => {
    const { id, job } = await planned();
    expect(await deliver(job, NOW + 90 * MIN)).toBe('sent');
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0].tokens).toEqual(['dad-phone-token']);
    expect(push.sent[0].message).toMatchObject({
      title: 'תזכורת',
      body: 'תזכורת: בעוד 30 דקות — לאסוף את הילדות',
      tag: `parent-task-${id}`,
      ttlMs: 30 * MIN,
    });
    expect(await deliver(job, NOW + 91 * MIN)).toBe('already-sent');
    expect(push.sent).toHaveLength(1);
    expect((await db.doc(`${F()}/parentTasks/${id}`).get()).get('notifiedAt')).toBeTruthy();
  });

  it('a task assigned to Mom notifies only Mom’s phone', async () => {
    const id = await addTask(NOW + 120 * MIN, { assigneeUid: 'mom', createdBy: 'mom' });
    await schedule(id);
    await deliver(queue.only()[1].job, NOW + 90 * MIN);
    expect(push.sent[0].tokens).toEqual(['mom-phone-token']);
  });

  it('two deliveries at the same moment: one sends, the other is retried later and then stops', async () => {
    const { job } = await planned();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    push.next = async (tokens) => {
      await gate;
      return { delivered: tokens.length, invalidTokens: [], transientFailures: 0 };
    };
    const first = deliver(job, NOW + 90 * MIN);
    await new Promise((r) => setTimeout(r, 200));
    await expect(deliver(job, NOW + 90 * MIN + 1_000)).rejects.toBeInstanceOf(RetryLater);
    release();
    expect(await first).toBe('sent');
    expect(await deliver(job, NOW + 91 * MIN)).toBe('already-sent');
    expect(push.sent).toHaveLength(1);
  });

  it('a temporary FCM failure releases the claim and asks Cloud Tasks to retry; the retry sends', async () => {
    const { id, job } = await planned();
    push.next = () => ({ delivered: 0, invalidTokens: [], transientFailures: 1 });
    await expect(deliver(job, NOW + 90 * MIN)).rejects.toBeInstanceOf(RetryLater);
    expect((await notifyOf(id)).claimedAtMs).toBeNull();
    push.next = (tokens) => ({ delivered: tokens.length, invalidTokens: [], transientFailures: 0 });
    expect(await deliver(job, NOW + 91 * MIN)).toBe('sent');
    expect(push.sent[1].message.body).toBe('תזכורת: בעוד 29 דקות — לאסוף את הילדות');
  });

  it('an FCM exception is retried the same way', async () => {
    const { job } = await planned();
    push.next = () => {
      throw new Error('UNAVAILABLE');
    };
    await expect(deliver(job, NOW + 90 * MIN)).rejects.toBeInstanceOf(RetryLater);
    push.next = (tokens) => ({ delivered: tokens.length, invalidTokens: [], transientFailures: 0 });
    expect(await deliver(job, NOW + 90 * MIN + 30_000)).toBe('sent');
  });

  it('a crash after sending: the claim expires after 2 minutes and the retry sends again (duplicate, never lost)', async () => {
    const { id, job } = await planned();
    // Simulate an attempt that claimed and sent, then died before recording it.
    await db.doc(`${F()}/parentTasks/${id}`).update({ 'notify.claimedAtMs': NOW + 90 * MIN, 'notify.attempts': 1 });
    await expect(deliver(job, NOW + 90 * MIN + LEASE_MS - 1_000)).rejects.toBeInstanceOf(RetryLater);
    expect(push.sent).toHaveLength(0);
    expect(await deliver(job, NOW + 90 * MIN + LEASE_MS)).toBe('sent');
    expect((await notifyOf(id)).attempts).toBe(2);
  });

  it('a retry that arrives after the due time sends nothing (it would no longer be true)', async () => {
    const { job } = await planned();
    expect(await deliver(job, NOW + 120 * MIN)).toBe('too-late');
    expect(push.sent).toHaveLength(0);
  });

  it('completed between planning and sending: nothing is sent', async () => {
    const { id, job } = await planned();
    await change(id, { done: true, doneBy: 'mom', doneAt: Timestamp.fromMillis(NOW) }, NOW + MIN); // trigger not run yet
    expect(await deliver(job, NOW + 90 * MIN)).toBe('closed');
    expect(push.sent).toHaveLength(0);
  });

  it('retired push addresses are removed; with no phone left nothing is retried', async () => {
    const { id, job } = await planned();
    push.next = (tokens) => ({ delivered: 0, invalidTokens: tokens, transientFailures: 0 });
    expect(await deliver(job, NOW + 90 * MIN)).toBe('no-device');
    expect((await db.doc(`${F()}/devices/dad-phone-token`).get()).exists).toBe(false);
    expect((await db.doc(`${F()}/devices/mom-phone-token`).get()).exists).toBe(true);
    expect((await notifyOf(id)).lastError).toBe('no-device');
  });

  it('one of two phones retired: the other still gets it, and it counts as sent', async () => {
    await db.doc(`${F()}/devices/dad-tablet-token`).set({ uid: 'dad', token: 'dad-tablet-token', platform: 'android', updatedAt: Timestamp.now() });
    const { job } = await planned();
    push.next = () => ({ delivered: 1, invalidTokens: ['dad-tablet-token'], transientFailures: 0 });
    expect(await deliver(job, NOW + 90 * MIN)).toBe('sent');
    expect(push.sent[0].tokens.sort()).toEqual(['dad-phone-token', 'dad-tablet-token']);
    expect((await db.doc(`${F()}/devices/dad-tablet-token`).get()).exists).toBe(false);
  });

  it('a reopened task whose notification was already sent is not notified again for the same time', async () => {
    const { id, job } = await planned();
    await deliver(job, NOW + 90 * MIN);
    await change(id, { done: true, doneBy: 'dad', doneAt: Timestamp.fromMillis(NOW) }, NOW + 91 * MIN);
    expect(await schedule(id, NOW + 91 * MIN)).toBe('noop');
    await change(id, { done: false, doneBy: null, doneAt: null }, NOW + 92 * MIN);
    expect(await schedule(id, NOW + 92 * MIN)).toBe('noop');
    expect(push.sent).toHaveLength(1);
  });

  it('parents’ tasks never touch the children’s data', async () => {
    const { job } = await planned();
    await deliver(job, NOW + 90 * MIN);
    for (const c of ['summaries', 'hearts', 'sadEvents', 'sadWeeks', 'consequences', 'tasks', 'taskDone', 'moneyEntries', 'weeklyPayouts']) {
      expect((await db.collection(`${F()}/${c}`).get()).size).toBe(0);
    }
  });
});

describe('each parent chooses the reminder (D98)', () => {
  it('a day before: planned 24 hours ahead, and the text names the day and time', async () => {
    const due = NOW + 2 * 24 * 60 * MIN; // 10.12 14:00 in Israel
    const id = await addTask(due, { reminderMinutes: 1440 });
    expect(await schedule(id)).toBe('scheduled');
    const [, { job, at }] = queue.only();
    expect(at.getTime()).toBe(due - 24 * 60 * MIN);
    expect(await deliver(job, due - 24 * 60 * MIN)).toBe('sent');
    expect(push.sent[0].message.body).toBe('תזכורת: מחר ב-14:00 — לאסוף את הילדות');
  });

  it('no reminder: nothing is planned, and choosing none later cancels the planned one', async () => {
    const none = await addTask(NOW + 120 * MIN, { reminderMinutes: null });
    expect(await schedule(none)).toBe('noop');
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    const [oldId, { job }] = queue.only();
    await change(id, { reminderMinutes: null, updatedBy: 'dad' }, NOW + MIN);
    expect(await schedule(id, NOW + MIN)).toBe('cancelled');
    expect(queue.removed).toEqual([oldId]);
    expect(await deliver(job, NOW + 90 * MIN)).toBe('stale');
    expect(push.sent).toHaveLength(0);
  });

  it('Dad changes the reminder on Mom’s task: the old one is replaced, only the new one is sent', async () => {
    const id = await addTask(NOW + 120 * MIN); // no choice yet = 30 minutes
    await schedule(id);
    const [oldId, old] = queue.only();
    await change(id, { reminderMinutes: 10, updatedBy: 'dad' }, NOW + MIN);
    expect(await schedule(id, NOW + MIN)).toBe('scheduled');
    expect(queue.removed).toEqual([oldId]);
    const [, fresh] = queue.only();
    expect(fresh.at.getTime()).toBe(NOW + 110 * MIN);
    expect(await deliver(old.job, NOW + 90 * MIN)).toBe('stale');
    expect(await deliver(fresh.job, NOW + 110 * MIN)).toBe('sent');
    expect(push.sent.map((s) => s.message.body)).toEqual(['תזכורת: בעוד 10 דקות — לאסוף את הילדות']);
  });

  it('at the time: sent at the due time saying "now", and still within a few minutes on a retry', async () => {
    const due = NOW + 60 * MIN;
    const id = await addTask(due, { reminderMinutes: 0 });
    await schedule(id);
    const [, { job, at }] = queue.only();
    expect(at.getTime()).toBe(due);
    push.next = () => ({ delivered: 0, invalidTokens: [], transientFailures: 1 });
    await expect(deliver(job, due)).rejects.toBeInstanceOf(RetryLater);
    push.next = (tokens) => ({ delivered: tokens.length, invalidTokens: [], transientFailures: 0 });
    expect(await deliver(job, due + 3 * MIN)).toBe('sent');
    expect(push.sent.at(-1)!.message.body).toBe('תזכורת: עכשיו — לאסוף את הילדות');
    expect(push.sent.at(-1)!.message.ttlMs).toBe(10 * MIN);
    expect(await notifyOf(id)).toMatchObject({ leadMs: 0 });
  });

  it('a task planned before D98 (no lead on record, no choice) is left exactly as it was', async () => {
    const id = await addTask(NOW + 120 * MIN);
    await schedule(id);
    const raw = { ...(await notifyOf(id)) };
    delete raw.leadMs;
    await db.doc(`${F()}/parentTasks/${id}`).update({ notify: raw });
    expect(await schedule(id, NOW + MIN)).toBe('noop');
  });
});
