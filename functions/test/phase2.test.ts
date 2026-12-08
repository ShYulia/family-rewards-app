/**
 * Phase 2 server logic against the Firestore emulator (run via `npm test`):
 * sad-face weekly counting and consequences, money entries, weekly payouts.
 */
import { randomUUID } from 'node:crypto';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyMoneyEntry } from '../src/applyMoneyEntry.js';
import { applyPayout } from '../src/applyPayout.js';
import { applyConsequence, applySadEvent } from '../src/applySadEvent.js';
import { autoPayout, israelToday, runFridayPayouts } from '../src/fridayPayouts.js';
import { splitChore } from '../scripts/splitChore.js';

let db: Firestore;
let fid: string;
const F = () => `families/${fid}`;

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with the Firestore emulator: npm test');
  db = getFirestore(initializeApp({ projectId: 'demo-family-rewards-phase2' }, 'phase2-test'));
});

afterAll(async () => {
  await Promise.all(getApps().map((a) => deleteApp(a)));
});

beforeEach(async () => {
  fid = `fam-${randomUUID().slice(0, 8)}`;
  await db.doc(`${F()}/settings/config`).set({ heartThreshold: 20, weeklyMaxAgorot: 2000 });
});

const summary = async (childId = 'naomi') => (await db.doc(`${F()}/summaries/${childId}`).get()).data() ?? {};

// ---------- Behaviour reminders (stored as sadEvents) ----------

async function addSad(localDate: string, childId = 'naomi') {
  const id = randomUUID();
  await db.doc(`${F()}/sadEvents/${id}`).set({ childId, note: null, localDate, createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
  await applySadEvent(db, fid, id);
  return id;
}

async function removeSad(id: string) {
  await db.doc(`${F()}/sadEvents/${id}`).update({ removedAt: FieldValue.serverTimestamp(), removedBy: 'dad', removeReason: 'mistake' });
  return applySadEvent(db, fid, id);
}

async function resolveSad(id: string) {
  await db.doc(`${F()}/sadEvents/${id}`).update({ resolvedAt: FieldValue.serverTimestamp(), resolvedBy: 'mom', resolveNote: 'apologised and helped' });
  return applySadEvent(db, fid, id);
}

async function setDay(id: string, change: Record<string, unknown>) {
  await db.doc(`${F()}/consequences/${id}`).update(change);
  return applyConsequence(db, fid, id);
}

const week = async (weekId: string, childId = 'naomi') => (await db.doc(`${F()}/sadWeeks/${childId}_${weekId}`).get()).data();
const consequences = async () =>
  (await db.collection(`${F()}/consequences`).get()).docs.map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>);
const reminder = async (id: string) => (await db.doc(`${F()}/sadEvents/${id}`).get()).data() ?? {};

describe('behaviour reminders and the tablet-free day', () => {
  it('makes one day due at the 3rd reminder of a Sunday–Saturday week, linked to those three', async () => {
    const a = await addSad('2026-11-22'); // Sunday
    const b = await addSad('2026-11-24');
    expect(await consequences()).toHaveLength(0);
    expect(await week('2026-11-22')).toMatchObject({ count: 2, open: 2 });
    const c = await addSad('2026-11-28'); // Saturday — same week
    expect(await week('2026-11-22')).toMatchObject({ count: 3, open: 0, pendingActive: 3, consequencesActive: 1 });
    const [day] = await consequences();
    expect(day).toMatchObject({ id: c, childId: 'naomi', weekId: '2026-11-22', status: 'due', reminderIds: [a, b, c], resolvedCount: 0 });
    expect(await reminder(a)).toMatchObject({ consequenceId: c, clearedAt: null });
  });

  it('starts a new count on Sunday; the 4th starts a new row and the 6th makes a second day', async () => {
    for (const d of ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']) await addSad(d);
    await addSad('2026-11-29'); // next Sunday → new week
    expect(await week('2026-11-22')).toMatchObject({ count: 5, open: 2, pendingActive: 3, consequencesActive: 1 });
    expect(await week('2026-11-29')).toMatchObject({ count: 1, open: 1, consequencesActive: 0 });
    await addSad('2026-11-27');
    expect(await week('2026-11-22')).toMatchObject({ count: 6, consequencesActive: 2 });
    expect(await consequences()).toHaveLength(2);
  });

  it('an open tablet-free day survives the Sunday reset; the new week starts at zero (D48, D83)', async () => {
    await addSad('2026-11-24');
    await addSad('2026-11-25');
    const third = await addSad('2026-11-26');
    // Sunday: what the child's tablet reads for the new week, and her open days.
    const newWeek = await db.collection(`${F()}/sadWeeks`).where('childId', '==', 'naomi').where('weekId', '==', '2026-11-29').get();
    expect(newWeek.empty).toBe(true);
    const open = await db.collection(`${F()}/consequences`).where('childId', '==', 'naomi').where('status', 'in', ['due', 'scheduled']).get();
    expect(open.docs.map((d) => d.id)).toEqual([third]);
    // A reminder in the new week counts there and leaves last week's day alone.
    const latest = await addSad('2026-11-29');
    expect(await week('2026-11-29')).toMatchObject({ count: 1, consequencesActive: 0 });
    expect(await removeSad(latest)).toBe('updated');
    expect((await db.doc(`${F()}/consequences/${third}`).get()).data()).toMatchObject({ status: 'due', weekId: '2026-11-22' });
  });

  it('counts children independently', async () => {
    await addSad('2026-11-22', 'naomi');
    await addSad('2026-11-22', 'arbel');
    await addSad('2026-11-22', 'arbel');
    expect(await week('2026-11-22', 'naomi')).toMatchObject({ count: 1 });
    expect(await week('2026-11-22', 'arbel')).toMatchObject({ count: 2 });
  });

  it('counts each reminder exactly once: running again changes nothing', async () => {
    const id = await addSad('2026-11-22');
    expect(await applySadEvent(db, fid, id)).toBe('noop');
    expect(await applySadEvent(db, fid, id)).toBe('noop');
    expect(await week('2026-11-22')).toMatchObject({ count: 1 });
  });

  it('a resolved reminder no longer counts toward three (D85)', async () => {
    const a = await addSad('2026-11-22');
    await addSad('2026-11-23');
    expect(await resolveSad(a)).toBe('updated');
    expect(await week('2026-11-22')).toMatchObject({ count: 1, open: 1, resolved: 1 });
    expect((await week('2026-11-22'))?.lastResolvedMs).toBeGreaterThan(0);
    await addSad('2026-11-24');
    expect(await consequences()).toHaveLength(0);
    expect(await week('2026-11-22')).toMatchObject({ count: 2, open: 2 });
  });

  it('resolving after the day was triggered keeps the day; the parents decide to cancel it (D85)', async () => {
    const a = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const c = await addSad('2026-11-24');
    await setDay(c, { status: 'scheduled', scheduledDate: '2026-11-27' });
    await resolveSad(a);
    const [day] = await consequences();
    expect(day).toMatchObject({ status: 'scheduled', scheduledDate: '2026-11-27', resolvedCount: 1 });
    expect(await week('2026-11-22')).toMatchObject({ pendingActive: 2, resolved: 1 });
    // The parents cancel it: all three are cleared and no new day appears.
    await setDay(c, { status: 'cancelled', cancelledBy: 'mom', cancelledAt: FieldValue.serverTimestamp() });
    expect(await consequences()).toHaveLength(1);
    expect(await week('2026-11-22')).toMatchObject({ count: 0, open: 0, pendingActive: 0, cleared: 3, consequencesActive: 0 });
    expect((await reminder(c)).clearedAt).not.toBeNull();
  });

  it('removing one given by mistake cancels a day that has not taken place (D54)', async () => {
    const first = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const third = await addSad('2026-11-24');
    await setDay(third, { status: 'scheduled', scheduledDate: '2026-11-27' });
    expect(await removeSad(first)).toBe('updated');
    const [c] = await consequences();
    expect(c).toMatchObject({ status: 'cancelled', cancelledBecauseOf: first, scheduledDate: '2026-11-27' });
    expect(await week('2026-11-22')).toMatchObject({ count: 2, open: 2, consequencesActive: 0 });
    // Reaching three again makes a new day.
    await addSad('2026-11-25');
    expect((await consequences()).filter((x) => x.status === 'due')).toHaveLength(1);
  });

  it('…but keeps the day and its date when a 4th reminder of that week can take the mistaken one’s place', async () => {
    const first = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const third = await addSad('2026-11-24');
    const fourth = await addSad('2026-11-25');
    await setDay(third, { status: 'scheduled', scheduledDate: '2026-11-27' });
    await removeSad(first);
    const [c] = await consequences();
    expect(c).toMatchObject({ status: 'scheduled', scheduledDate: '2026-11-27' });
    expect(c.reminderIds).toContain(fourth);
    expect(c.reminderIds).not.toContain(first);
  });

  it('completing the day clears its reminders: a fresh start (D86)', async () => {
    const a = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const c = await addSad('2026-11-24');
    const d = await addSad('2026-11-25'); // given after the day was triggered
    await setDay(c, { status: 'completed', completedBy: 'mom', completedAt: FieldValue.serverTimestamp() });
    expect(await week('2026-11-22')).toMatchObject({ count: 1, open: 1, pendingActive: 0, cleared: 3 });
    expect((await reminder(a)).clearedAt).not.toBeNull();
    expect((await reminder(d)).clearedAt ?? null).toBeNull();
    // Two more make a new day: 4th, 5th, 6th — no "only at six" any more.
    await addSad('2026-11-26');
    await addSad('2026-11-27');
    expect((await consequences()).filter((x) => x.status === 'due')).toHaveLength(1);
    // A mistake found later in the completed day changes only its history.
    await removeSad(a);
    expect((await consequences()).find((x) => x.id === c)).toMatchObject({ status: 'completed' });
  });

  it('links an existing day from before this update instead of creating a second one', async () => {
    const ids: string[] = [];
    for (const d of ['2026-11-22', '2026-11-23', '2026-11-24']) {
      const id = randomUUID();
      await db.doc(`${F()}/sadEvents/${id}`).set({ childId: 'naomi', localDate: d, createdAt: FieldValue.serverTimestamp(), createdBy: 'mom', countedAt: FieldValue.serverTimestamp(), weekId: '2026-11-22' });
      ids.push(id);
    }
    await db.doc(`${F()}/consequences/${ids[2]}`).set({ childId: 'naomi', weekId: '2026-11-22', status: 'due', triggeredBy: ids[2], dueAt: FieldValue.serverTimestamp() });
    await db.doc(`${F()}/sadWeeks/naomi_2026-11-22`).set({ childId: 'naomi', weekId: '2026-11-22', count: 3, consequencesActive: 1 });
    await addSad('2026-11-25');
    const all = await consequences();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ reminderIds: ids });
    expect(await week('2026-11-22')).toMatchObject({ open: 1, pendingActive: 3 });
  });

  it('a reminder removed before the server saw it never counts', async () => {
    const id = randomUUID();
    await db.doc(`${F()}/sadEvents/${id}`).set({ childId: 'naomi', localDate: '2026-11-22', createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
    await db.doc(`${F()}/sadEvents/${id}`).update({ removedAt: FieldValue.serverTimestamp(), removedBy: 'mom' });
    await applySadEvent(db, fid, id);
    expect(await applySadEvent(db, fid, id)).toBe('noop');
    expect(await week('2026-11-22')).toMatchObject({ count: 0, open: 0 });
  });

  it('never touches hearts or money, also when resolving, completing or cancelling', async () => {
    await db.doc(`${F()}/summaries/naomi`).set({ heartProgress: 5, moneyAgorot: 700 });
    const a = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const c = await addSad('2026-11-24');
    await resolveSad(a);
    await setDay(c, { status: 'completed', completedBy: 'mom', completedAt: FieldValue.serverTimestamp() });
    expect(await summary()).toEqual({ heartProgress: 5, moneyAgorot: 700 });
  });

  it('stays consistent when several reminders are processed at once', async () => {
    const ids = await Promise.all(
      Array.from({ length: 6 }, async () => {
        const id = randomUUID();
        await db.doc(`${F()}/sadEvents/${id}`).set({ childId: 'naomi', localDate: '2026-11-22', createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
        return id;
      }),
    );
    await Promise.all(ids.map((id) => applySadEvent(db, fid, id)));
    expect(await week('2026-11-22')).toMatchObject({ count: 6, open: 0, consequencesActive: 2 });
    const days = await consequences();
    expect(days).toHaveLength(2);
    // Every reminder belongs to exactly one day.
    expect(new Set(days.flatMap((d) => d.reminderIds as string[])).size).toBe(6);
  });
});

// ---------- Money entries ----------

async function addMoney(type: string, amount: number, childId = 'naomi') {
  const id = randomUUID();
  await db.doc(`${F()}/moneyEntries/${id}`).set({ childId, type, amount, note: 'test', localDate: '2026-11-27', createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
  return { id, result: await applyMoneyEntry(db, fid, id) };
}

describe('money entries', () => {
  it('applies bonuses and purchases', async () => {
    expect((await addMoney('bonus', 2000)).result).toBe('applied');
    expect((await addMoney('purchase', 1300)).result).toBe('applied');
    expect(await summary()).toMatchObject({ moneyAgorot: 700 });
  });

  it('never lets the wallet go below zero', async () => {
    await addMoney('bonus', 500);
    const { id, result } = await addMoney('purchase', 600);
    expect(result).toBe('rejected-insufficient');
    expect((await db.doc(`${F()}/moneyEntries/${id}`).get()).data()).toMatchObject({ status: 'rejected', rejectReason: 'insufficient' });
    expect(await summary()).toMatchObject({ moneyAgorot: 500 });
    expect((await addMoney('correction', -600)).result).toBe('rejected-insufficient');
    expect((await addMoney('correction', -500)).result).toBe('applied');
    expect(await summary()).toMatchObject({ moneyAgorot: 0 });
  });

  it('applies each entry exactly once', async () => {
    const { id } = await addMoney('bonus', 300);
    expect(await applyMoneyEntry(db, fid, id)).toBe('noop');
    expect(await summary()).toMatchObject({ moneyAgorot: 300 });
  });

  it('rejects invalid amounts', async () => {
    expect((await addMoney('purchase', -100)).result).toBe('rejected-invalid');
    expect((await addMoney('bonus', 1.5)).result).toBe('rejected-invalid');
  });

  it('stays consistent when both parents record purchases at the same moment', async () => {
    await addMoney('bonus', 1000);
    const ids = await Promise.all(
      [400, 400, 400].map(async (amount) => {
        const id = randomUUID();
        await db.doc(`${F()}/moneyEntries/${id}`).set({ childId: 'naomi', type: 'purchase', amount, note: 'x', localDate: '2026-11-27', createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
        return id;
      }),
    );
    const results = await Promise.all(ids.map((id) => applyMoneyEntry(db, fid, id)));
    expect(results.filter((r) => r === 'applied')).toHaveLength(2);
    expect(results.filter((r) => r === 'rejected-insufficient')).toHaveLength(1);
    expect(await summary()).toMatchObject({ moneyAgorot: 200 });
  });
});

// ---------- Weekly payouts ----------

async function seedTasks() {
  const all = [0, 1, 2, 3, 4]; // Sunday–Thursday
  await db.doc(`${F()}/tasks/arbel-dishwasher`).set({ childId: 'arbel', title: 'מדיח', days: all, startDate: '2026-11-01', endDate: null });
  await db.doc(`${F()}/tasks/arbel-playroom`).set({ childId: 'arbel', title: 'חדר משחקים', days: all, startDate: '2026-11-01', endDate: null });
  await db.doc(`${F()}/tasks/naomi-rooms`).set({ childId: 'naomi', title: 'סלון וחדר שינה', days: all, startDate: '2026-11-01', endDate: null });
}

async function markDone(childId: string, date: string, taskId: string, done = true) {
  await db.doc(`${F()}/taskDone/${childId}_${date}_${taskId}`).set({ childId, date, taskId, done, updatedBy: 'mom' });
}

// Period paid on Friday 2026-11-27: Sunday 22 – Thursday 26.
const PERIOD_DAYS = ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'];

async function requestPayout(childId: string, friday = '2026-11-27') {
  const id = `${childId}_${friday}`;
  await db.doc(`${F()}/weeklyPayouts/${id}`).set({ childId, periodId: friday, requestedBy: 'mom', requestedAt: FieldValue.serverTimestamp() });
  return { id, result: await applyPayout(db, fid, id) };
}

describe('weekly payout (4 ₪ a day split among its chores, Sunday–Thursday, paid Friday)', () => {
  it('pays 4 ₪ per fully completed day and records a weekly money entry', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    await markDone('naomi', '2026-11-24', 'naomi-rooms', false); // corrected to not done → 4 of 5 days
    await markDone('naomi', '2026-11-27', 'naomi-rooms'); // Friday: a day off, never counts
    await markDone('naomi', '2026-11-20', 'naomi-rooms'); // previous Friday: outside the period

    const { id, result } = await requestPayout('naomi');
    expect(result).toBe('paid');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({
      status: 'paid',
      periodStart: '2026-11-22',
      periodEnd: '2026-11-26',
      daysScheduled: 5,
      daysCompleted: 4,
      daysExcused: 0,
      amountAgorot: 1600,
    });
    expect(await summary()).toMatchObject({ moneyAgorot: 1600, paidThrough: '2026-11-26' });
    expect((await db.doc(`${F()}/moneyEntries/weekly_${id}`).get()).data()).toMatchObject({
      type: 'weekly',
      amount: 1600,
      daysCompleted: 4,
      daysScheduled: 5,
      status: 'applied',
      balanceAfter: 1600,
    });
  });

  it('pays each done chore its share of the day; two chores never earn more than 4 ₪ a day', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) {
      await markDone('arbel', d, 'arbel-dishwasher');
      await markDone('arbel', d, 'arbel-playroom');
    }
    await markDone('arbel', '2026-11-25', 'arbel-playroom', false); // Wednesday half done → 2 ₪
    const { id } = await requestPayout('arbel');
    expect(await summary('arbel')).toMatchObject({ moneyAgorot: 1800 });
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ choresScheduled: 10, choresDone: 9, daysCompleted: 4 });
    expect((await db.doc(`${F()}/moneyEntries/weekly_${id}`).get()).data()).toMatchObject({ choresScheduled: 10, choresDone: 9 });
  });

  it('splits uneven days in whole agorot using the chores’ list order, exactly like the app', async () => {
    const all = [0, 1, 2, 3, 4];
    for (const [i, id] of ['naomi-a', 'naomi-b', 'naomi-c'].entries()) {
      await db.doc(`${F()}/tasks/${id}`).set({ childId: 'naomi', title: id, days: all, order: 2 - i, startDate: '2026-11-01', endDate: null });
    }
    await markDone('naomi', '2026-11-22', 'naomi-c'); // order 0 → the 1.34 ₪ share
    await markDone('naomi', '2026-11-23', 'naomi-a'); // order 2 → 1.33 ₪
    for (const id of ['naomi-a', 'naomi-b', 'naomi-c']) await markDone('naomi', '2026-11-24', id); // full day: 4 ₪
    await requestPayout('naomi');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 134 + 133 + 400 });
  });

  it('counts excused days as earned', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS.slice(1)) await markDone('naomi', d, 'naomi-rooms');
    await db.doc(`${F()}/excusedDays/naomi_2026-11-22`).set({ childId: 'naomi', date: '2026-11-22', excused: true });
    const { id } = await requestPayout('naomi');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ daysCompleted: 4, daysExcused: 1, amountAgorot: 2000 });
  });

  it('pays the full amount when the whole week is excused (vacation)', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) await db.doc(`${F()}/excusedDays/naomi_${d}`).set({ childId: 'naomi', date: d, excused: true });
    const { id } = await requestPayout('naomi');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ daysExcused: 5, amountAgorot: 2000 });
    expect(await summary()).toMatchObject({ moneyAgorot: 2000 });
  });

  it('keeps old schedules for old days after a chore is edited', async () => {
    // Naomi's chore ran every day until Tuesday; from Wednesday a new version runs only on Thursday.
    await db.doc(`${F()}/tasks/naomi-rooms`).set({ childId: 'naomi', days: [0, 1, 2, 3, 4], startDate: '2026-11-01', endDate: '2026-11-24' });
    await db.doc(`${F()}/tasks/naomi-rooms-v2`).set({ childId: 'naomi', days: [4], startDate: '2026-11-25', endDate: null });
    for (const d of ['2026-11-22', '2026-11-23', '2026-11-24']) await markDone('naomi', d, 'naomi-rooms');
    await markDone('naomi', '2026-11-26', 'naomi-rooms-v2');
    const { id } = await requestPayout('naomi');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ daysScheduled: 4, daysCompleted: 4, amountAgorot: 1600 });
  });

  it('closes a week without chores without creating a money entry', async () => {
    const { id, result } = await requestPayout('naomi');
    expect(result).toBe('empty');
    expect((await db.doc(`${F()}/moneyEntries/weekly_${id}`).get()).exists).toBe(false);
    expect(await summary()).toMatchObject({ paidThrough: '2026-11-26' });
  });

  it('credits a week only once, even if processed again', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    const { id } = await requestPayout('naomi');
    expect(await applyPayout(db, fid, id)).toBe('noop');
    expect(await summary()).toMatchObject({ moneyAgorot: 2000 });
  });

  it('rejects a request that is not for a Friday', async () => {
    await seedTasks();
    const id = 'naomi_2026-11-26';
    await db.doc(`${F()}/weeklyPayouts/${id}`).set({ childId: 'naomi', periodId: '2026-11-26', requestedBy: 'mom' });
    expect(await applyPayout(db, fid, id)).toBe('invalid');
    expect((await summary()).moneyAgorot).toBeUndefined();
  });

  it('adds to the existing wallet balance', async () => {
    await seedTasks();
    await addMoney('bonus', 500);
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    await requestPayout('naomi');
    expect(await summary()).toMatchObject({ moneyAgorot: 2500 });
  });
});

describe('automatic Friday-morning payout', () => {
  async function seedChildren() {
    await db.doc(`${F()}/children/arbel`).set({ name: 'ארבל', order: 0 });
    await db.doc(`${F()}/children/naomi`).set({ name: 'נעמי', order: 1 });
    await seedTasks();
  }
  const weeklyEntries = async () =>
    (await db.collection(`${F()}/moneyEntries`).where('type', '==', 'weekly').get()).docs.map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>);

  it('pays every child of the family on Friday', async () => {
    await seedChildren();
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    for (const d of PERIOD_DAYS.slice(0, 3)) {
      await markDone('arbel', d, 'arbel-dishwasher');
      await markDone('arbel', d, 'arbel-playroom');
    }
    await autoPayout(db, fid, 'naomi', '2026-11-27');
    await autoPayout(db, fid, 'arbel', '2026-11-27');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 2000, paidThrough: '2026-11-26' });
    expect(await summary('arbel')).toMatchObject({ moneyAgorot: 1200, paidThrough: '2026-11-26' });
    const payout = (await db.doc(`${F()}/weeklyPayouts/naomi_2026-11-27`).get()).data();
    expect(payout).toMatchObject({ requestedBy: 'auto', status: 'paid' });
  });

  it('never pays twice: repeated and concurrent runs credit once', async () => {
    await seedChildren();
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    await Promise.all([1, 2, 3].map(() => autoPayout(db, fid, 'naomi', '2026-11-27')));
    expect(await autoPayout(db, fid, 'naomi', '2026-11-27')).toBe('noop'); // request exists and was already applied
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 2000 });
    expect(await weeklyEntries()).toHaveLength(1);
  });

  it('skips a week whose days are already locked by a later payment', async () => {
    await seedChildren();
    await db.doc(`${F()}/summaries/naomi`).set({ paidThrough: '2026-11-26', moneyAgorot: 100 });
    expect(await autoPayout(db, fid, 'naomi', '2026-11-20')).toBe('already-locked');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 100 });
  });

  it('does not pay again a week a parent already paid by hand', async () => {
    await seedChildren();
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    await requestPayout('naomi');
    expect(await autoPayout(db, fid, 'naomi', '2026-11-27')).toBe('noop');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 2000 });
  });

  it('runs for the whole family on a Friday and catches up a missed earlier Friday', async () => {
    await seedChildren();
    // The week before (15–19 Nov) was never paid; Naomi completed Sunday and Monday.
    await markDone('naomi', '2026-11-15', 'naomi-rooms');
    await markDone('naomi', '2026-11-16', 'naomi-rooms');
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    const results = (await runFridayPayouts(db, '2026-11-27')).filter((r) => r.familyId === fid);
    // 8–12 Nov had chores but none done → paid 0 ₪; 15–19 Nov → 8 ₪; 22–26 Nov → 20 ₪.
    expect(results.filter((r) => r.childId === 'naomi').map((r) => [r.friday, r.result])).toEqual([
      ['2026-11-13', 'paid'],
      ['2026-11-20', 'paid'],
      ['2026-11-27', 'paid'],
    ]);
    expect((await db.doc(`${F()}/weeklyPayouts/naomi_2026-11-13`).get()).data()).toMatchObject({ amountAgorot: 0, daysCompleted: 0 });
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 800 + 2000, paidThrough: '2026-11-26' });
    // A second run the same morning changes nothing.
    await runFridayPayouts(db, '2026-11-27');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 2800 });
  });

  it('uses the Israeli calendar date, not UTC', async () => {
    expect(israelToday(new Date('2026-11-27T04:00:00Z'))).toBe('2026-11-27'); // 06:00 Israel
    expect(israelToday(new Date('2026-11-26T22:30:00Z'))).toBe('2026-11-27'); // 00:30 Israel
  });
});

describe('editing chores never changes the past', () => {
  const NAOMI_SPLIT = [
    { id: 'naomi-living-room', title: 'לסדר את הסלון' },
    { id: 'naomi-bedroom', title: 'לסדר את חדר השינה' },
  ];
  const split = (today: string, extra: { dryRun?: boolean; childId?: string; oldId?: string } = {}) =>
    splitChore(db, { familyId: fid, childId: 'naomi', oldId: 'naomi-rooms', chores: NAOMI_SPLIT, today, ...extra });
  const task = async (id: string) => (await db.doc(`${F()}/tasks/${id}`).get()).data();

  it("splits Naomi's combined chore: old ends today, two new chores start tomorrow", async () => {
    await seedTasks();
    await db.doc(`${F()}/tasks/naomi-rooms`).update({ reminderTime: '19:30', time: '19:30', order: 2 });
    const result = await split('2026-11-24');
    expect(result).toMatchObject({ status: 'split', endedOld: true, created: ['naomi-living-room', 'naomi-bedroom'], startDate: '2026-11-25' });
    expect(await task('naomi-rooms')).toMatchObject({ endDate: '2026-11-24', title: 'סלון וחדר שינה' });
    expect(await task('naomi-living-room')).toMatchObject({ childId: 'naomi', title: 'לסדר את הסלון', days: [0, 1, 2, 3, 4], reminderTime: '19:30', startDate: '2026-11-25', endDate: null });
    expect(await task('naomi-bedroom')).toMatchObject({ title: 'לסדר את חדר השינה', startDate: '2026-11-25', order: 3 });
  });

  it('keeps earlier checkmarks and needs both new chores for a full day afterwards', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS.slice(0, 3)) await markDone('naomi', d, 'naomi-rooms'); // Sun–Tue, combined chore
    await split('2026-11-24');
    await markDone('naomi', '2026-11-25', 'naomi-living-room'); // Wednesday: one of two → 2 ₪
    await markDone('naomi', '2026-11-26', 'naomi-living-room'); // Thursday: both → earned
    await markDone('naomi', '2026-11-26', 'naomi-bedroom');
    expect((await db.doc(`${F()}/taskDone/naomi_2026-11-22_naomi-rooms`).get()).exists).toBe(true);
    await requestPayout('naomi');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 1800 }); // 4 full days + half of Wednesday
    const payout = (await db.doc(`${F()}/weeklyPayouts/naomi_2026-11-27`).get()).data();
    expect(payout).toMatchObject({ daysScheduled: 5, daysCompleted: 4 });
  });

  it('is safe to run again, and a dry run writes nothing', async () => {
    await seedTasks();
    expect(await split('2026-11-24', { dryRun: true })).toMatchObject({ status: 'split', created: ['naomi-living-room', 'naomi-bedroom'] });
    expect(await task('naomi-rooms')).toMatchObject({ endDate: null });
    expect(await task('naomi-living-room')).toBeUndefined();
    await split('2026-11-24');
    await db.doc(`${F()}/tasks/naomi-bedroom`).update({ title: 'edited by mom' });
    expect(await split('2026-11-25')).toMatchObject({ status: 'already-done' });
    expect(await task('naomi-rooms')).toMatchObject({ endDate: '2026-11-24' });
    expect(await task('naomi-bedroom')).toMatchObject({ title: 'edited by mom' });
  });

  it('refuses a missing chore or one that belongs to the other child', async () => {
    await seedTasks();
    expect(await split('2026-11-24', { oldId: 'nope' })).toMatchObject({ status: 'missing-old' });
    expect(await split('2026-11-24', { oldId: 'arbel-playroom' })).toMatchObject({ status: 'wrong-child' });
    expect(await task('arbel-playroom')).toMatchObject({ endDate: null });
    expect(await task('naomi-living-room')).toBeUndefined();
  });

  it('a chore deleted mid-week (ended yesterday) no longer counts from that day; earlier days keep it', async () => {
    await seedTasks();
    // Arbel: both chores Sun–Tue; playroom deleted on Wednesday (ends Tuesday); only dishwasher after.
    for (const d of PERIOD_DAYS.slice(0, 2)) {
      await markDone('arbel', d, 'arbel-dishwasher');
      await markDone('arbel', d, 'arbel-playroom');
    }
    await markDone('arbel', '2026-11-24', 'arbel-dishwasher'); // Tuesday: playroom not done → only the dishwasher's 2 ₪
    await db.doc(`${F()}/tasks/arbel-playroom`).update({ endDate: '2026-11-24' });
    for (const d of PERIOD_DAYS.slice(3)) await markDone('arbel', d, 'arbel-dishwasher');
    await requestPayout('arbel');
    expect(await summary('arbel')).toMatchObject({ moneyAgorot: 1800 }); // Sun, Mon, Wed, Thu 4 ₪ + Tuesday's dishwasher 2 ₪
  });

  it('a day is worth 4 ₪ however many chores it has', async () => {
    await seedTasks();
    for (const n of [1, 2, 3, 4]) {
      await db.doc(`${F()}/tasks/naomi-extra-${n}`).set({ childId: 'naomi', title: `extra ${n}`, days: [0, 1, 2, 3, 4], startDate: '2026-11-01', endDate: null });
    }
    for (const d of PERIOD_DAYS) {
      for (const id of ['naomi-rooms', 'naomi-extra-1', 'naomi-extra-2', 'naomi-extra-3', 'naomi-extra-4']) await markDone('naomi', d, id);
    }
    await requestPayout('naomi');
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 2000 });
  });
});
