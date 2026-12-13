/**
 * Children's one-time tasks (D94, D95) against the Firestore emulator: the push reminder pipeline
 * (shared with the parents' tasks; Cloud Tasks and FCM replaced by fakes), and the guarantee that
 * one-time tasks never take part in the allowance.
 */
import { randomUUID } from 'node:crypto';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { Timestamp, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyPayout } from '../src/applyPayout.js';
import { israelInstantMs } from '../src/oneTimeTaskLogic.js';
import {
  deliverReminder,
  scheduleOneTimeTaskReminder,
  type PushMessage,
  type PushResult,
  type PushSender,
  type ReminderJob,
  type ReminderQueue,
} from '../src/parentTaskReminders.js';

const MIN = 60_000;
const at = (d: string, t: string) => israelInstantMs(d, t);
const NOW = at('2026-12-16', '15:00'); // Wednesday afternoon in Israel

let db: Firestore;
let fid: string;
const F = () => `families/${fid}`;

class FakeQueue implements ReminderQueue {
  tasks = new Map<string, { job: ReminderJob; at: Date }>();
  used = new Set<string>();
  removed: string[] = [];
  async enqueue(job: ReminderJob, id: string, when: Date) {
    if (this.used.has(id)) return;
    this.used.add(id);
    this.tasks.set(id, { job, at: when });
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
  async send(tokens: string[], message: PushMessage): Promise<PushResult> {
    this.sent.push({ tokens, message });
    return { delivered: tokens.length, invalidTokens: [], transientFailures: 0 };
  }
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with the Firestore emulator: npm test');
  db = getFirestore(initializeApp({ projectId: 'demo-family-rewards-one-time' }, 'one-time-test'));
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
  await db.doc(`${F()}/members/arbel-uid`).set({ role: 'child', childId: 'arbel', displayName: 'ארבל' });
  await db.doc(`${F()}/members/naomi-uid`).set({ role: 'child', childId: 'naomi', displayName: 'נעמי' });
  await db.doc(`${F()}/members/dad`).set({ role: 'parent', displayName: 'אבא' });
  for (const [token, uid] of [
    ['arbel-tablet', 'arbel-uid'],
    ['naomi-tablet', 'naomi-uid'],
    ['dad-phone', 'dad'],
  ]) {
    await db.doc(`${F()}/devices/${token}`).set({ uid, token, platform: 'android', updatedAt: Timestamp.now() });
  }
});

async function addOneTime(extra: Record<string, unknown> = {}) {
  const id = randomUUID();
  await db.doc(`${F()}/oneTimeTasks/${id}`).set({
    childId: 'arbel',
    title: 'להכין תיק לטיול',
    date: '2026-12-16',
    reminderTime: '17:00',
    done: false,
    createdBy: 'dad',
    createdAt: Timestamp.fromMillis(NOW - MIN),
    updatedBy: 'dad',
    updatedAt: Timestamp.fromMillis(NOW - MIN),
    ...extra,
  });
  return id;
}

const schedule = (id: string, now = NOW) => scheduleOneTimeTaskReminder(db, queue, fid, id, now);
const deliver = (job: ReminderJob, now: number) => deliverReminder(db, push, queue, job, now);
const notifyOf = async (id: string) => (await db.doc(`${F()}/oneTimeTasks/${id}`).get()).get('notify');

describe('one-time task reminders: push to the girl\'s tablet (D95)', () => {
  it('plans one Cloud Task at the reminder time itself, marked as a one-time task', async () => {
    const id = await addOneTime();
    expect(await schedule(id)).toBe('scheduled');
    const [, task] = queue.only();
    expect(task.at.getTime()).toBe(at('2026-12-16', '17:00'));
    expect(task.job.kind).toBe('oneTime');
  });

  it('sends only to that girl\'s tablet, on the tablet reminder channel, with the task title', async () => {
    const id = await addOneTime();
    await schedule(id);
    const [, task] = queue.only();
    expect(await deliver(task.job, at('2026-12-16', '17:00'))).toBe('sent');
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0].tokens).toEqual(['arbel-tablet']);
    expect(push.sent[0].message.channelId).toBe('tidy-reminders');
    expect(push.sent[0].message.body).toBe('להכין תיק לטיול');
    expect(await deliver(task.job, at('2026-12-16', '17:01'))).toBe('already-sent');
  });

  it('still open after the reminder: the next one is planned for the same time tomorrow, and so on', async () => {
    const id = await addOneTime();
    await schedule(id);
    const first = queue.only();
    await deliver(first[1].job, at('2026-12-16', '17:00'));
    queue.tasks.clear();
    expect(await schedule(id, at('2026-12-16', '17:00') + 5_000)).toBe('scheduled');
    const second = queue.only();
    expect(second[1].at.getTime()).toBe(at('2026-12-17', '17:00'));
    expect(await deliver(second[1].job, at('2026-12-17', '17:00'))).toBe('sent');
    expect(push.sent).toHaveLength(2);
  });

  it('marked done or removed: the planned reminder is cancelled and nothing is sent', async () => {
    const doneId = await addOneTime();
    await schedule(doneId);
    const [doneTask, plannedDone] = queue.only();
    await db.doc(`${F()}/oneTimeTasks/${doneId}`).update({ done: true, doneBy: 'dad', doneDate: '2026-12-16', updatedAt: Timestamp.fromMillis(NOW) });
    expect(await schedule(doneId)).toBe('cancelled');
    expect(queue.removed).toContain(doneTask);
    expect(await deliver(plannedDone.job, at('2026-12-16', '17:00'))).toBe('stale');

    queue.tasks.clear();
    const removedId = await addOneTime();
    await schedule(removedId);
    const [, plannedRemoved] = queue.only();
    await db.doc(`${F()}/oneTimeTasks/${removedId}`).update({ deletedAt: Timestamp.fromMillis(NOW), deletedBy: 'dad', updatedAt: Timestamp.fromMillis(NOW) });
    expect(await schedule(removedId)).toBe('cancelled');
    expect(await deliver(plannedRemoved.job, at('2026-12-16', '17:00'))).toBe('stale');
    expect(push.sent).toHaveLength(0);
  });

  it('no reminder time: nothing planned; an old open task (carried forward) reminds today', async () => {
    const silent = await addOneTime({ reminderTime: null });
    expect(await schedule(silent)).toBe('noop');
    const old = await addOneTime({ date: '2026-12-10', reminderTime: '19:30' });
    expect(await schedule(old)).toBe('scheduled');
    expect(queue.only()[1].at.getTime()).toBe(at('2026-12-16', '19:30'));
  });

  it('a time already past today (beyond 30 minutes): first reminder tomorrow', async () => {
    const id = await addOneTime({ reminderTime: '08:00' });
    await schedule(id);
    expect(queue.only()[1].at.getTime()).toBe(at('2026-12-17', '08:00'));
    expect((await notifyOf(id)).dueMs).toBe(at('2026-12-17', '08:00'));
  });
});

describe('one-time tasks never take part in the allowance (D94)', () => {
  it('the Friday transfer pays exactly the same with or without done one-time tasks', async () => {
    await db.doc(`${F()}/settings/config`).set({ weeklyMaxAgorot: 2000 });
    await db.doc(`${F()}/children/arbel`).set({ name: 'ארבל', order: 0 });
    await db.doc(`${F()}/tasks/dishes`).set({ childId: 'arbel', title: 'מדיח', days: [0, 1, 2, 3, 4], startDate: '2026-12-01', endDate: null, order: 0, reminderTime: null });
    // Arbel did her chore on two days of the week of 13–17 December: 2 × 4 ₪ = 8 ₪.
    for (const date of ['2026-12-13', '2026-12-14']) {
      await db.doc(`${F()}/taskDone/arbel_${date}_dishes`).set({ childId: 'arbel', date, taskId: 'dishes', done: true });
    }
    // Plenty of one-time tasks that week, all done: they must change nothing.
    for (const date of ['2026-12-13', '2026-12-15', '2026-12-16', '2026-12-17']) {
      await addOneTime({ date, done: true, doneDate: date, doneBy: 'dad' });
    }
    await db.doc(`${F()}/weeklyPayouts/arbel_2026-12-18`).set({ childId: 'arbel', periodId: '2026-12-18', requestedBy: 'auto' });
    expect(await applyPayout(db, fid, 'arbel_2026-12-18')).toBe('paid');
    const summary = (await db.doc(`${F()}/summaries/arbel`).get()).data()!;
    expect(summary.moneyAgorot).toBe(800);
    const payout = (await db.doc(`${F()}/weeklyPayouts/arbel_2026-12-18`).get()).data()!;
    expect(payout.choresScheduled).toBe(5);
    expect(payout.choresDone).toBe(2);
  });
});
