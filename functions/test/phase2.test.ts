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
import { applySadEvent } from '../src/applySadEvent.js';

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

// ---------- Sad faces ----------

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

const week = async (weekId: string, childId = 'naomi') => (await db.doc(`${F()}/sadWeeks/${childId}_${weekId}`).get()).data();
const consequences = async () =>
  (await db.collection(`${F()}/consequences`).get()).docs.map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>);

describe('weekly sad-face count and consequences', () => {
  it('makes one consequence due at the 3rd sad face of a Sunday–Saturday week', async () => {
    await addSad('2026-11-22'); // Sunday
    await addSad('2026-11-24');
    expect(await consequences()).toHaveLength(0);
    const third = await addSad('2026-11-28'); // Saturday — same week
    expect(await week('2026-11-22')).toMatchObject({ count: 3, consequencesActive: 1 });
    const c = await consequences();
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ id: third, childId: 'naomi', weekId: '2026-11-22', status: 'due' });
  });

  it('starts a new count on Sunday, and the next consequence comes only at 6', async () => {
    for (const d of ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']) await addSad(d);
    await addSad('2026-11-29'); // next Sunday → new week
    expect(await week('2026-11-22')).toMatchObject({ count: 5, consequencesActive: 1 });
    expect(await week('2026-11-29')).toMatchObject({ count: 1, consequencesActive: 0 });
    await addSad('2026-11-27');
    expect(await week('2026-11-22')).toMatchObject({ count: 6, consequencesActive: 2 });
    expect(await consequences()).toHaveLength(2);
  });

  it('counts children independently', async () => {
    await addSad('2026-11-22', 'naomi');
    await addSad('2026-11-22', 'arbel');
    await addSad('2026-11-22', 'arbel');
    expect(await week('2026-11-22', 'naomi')).toMatchObject({ count: 1 });
    expect(await week('2026-11-22', 'arbel')).toMatchObject({ count: 2 });
  });

  it('counts each sad face exactly once', async () => {
    const id = await addSad('2026-11-22');
    expect(await applySadEvent(db, fid, id)).toBe('noop');
    expect(await applySadEvent(db, fid, id)).toBe('noop');
    expect(await week('2026-11-22')).toMatchObject({ count: 1 });
  });

  it('cancels a not-yet-completed consequence when a mistaken sad face is removed', async () => {
    const first = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const third = await addSad('2026-11-24');
    await db.doc(`${F()}/consequences/${third}`).update({ status: 'scheduled', scheduledDate: '2026-11-27' });
    expect(await removeSad(first)).toBe('uncounted-consequence-cancelled');
    const [c] = await consequences();
    expect(c).toMatchObject({ status: 'cancelled', cancelledBecauseOf: first, scheduledDate: '2026-11-27' });
    expect(await week('2026-11-22')).toMatchObject({ count: 2, consequencesActive: 0 });
    // Reaching three again creates a fresh consequence.
    await addSad('2026-11-25');
    expect((await consequences()).filter((x) => x.status === 'due')).toHaveLength(1);
  });

  it('keeps a completed consequence in history and never duplicates it after a recount', async () => {
    const first = await addSad('2026-11-22');
    await addSad('2026-11-23');
    const third = await addSad('2026-11-24');
    await db.doc(`${F()}/consequences/${third}`).update({ status: 'completed' });
    expect(await removeSad(first)).toBe('uncounted');
    await addSad('2026-11-25'); // back to 3
    const c = await consequences();
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ status: 'completed' });
  });

  it('ignores a sad face removed before the server counted it', async () => {
    const id = randomUUID();
    await db.doc(`${F()}/sadEvents/${id}`).set({ childId: 'naomi', localDate: '2026-11-22', createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
    await db.doc(`${F()}/sadEvents/${id}`).update({ removedAt: FieldValue.serverTimestamp(), removedBy: 'mom' });
    expect(await applySadEvent(db, fid, id)).toBe('skipped-removed');
    expect(await applySadEvent(db, fid, id)).toBe('noop');
    expect(await week('2026-11-22')).toBeUndefined();
  });

  it('never touches hearts or money', async () => {
    await db.doc(`${F()}/summaries/naomi`).set({ heartProgress: 5, moneyAgorot: 700 });
    for (const d of ['2026-11-22', '2026-11-23', '2026-11-24']) await addSad(d);
    expect(await summary()).toEqual({ heartProgress: 5, moneyAgorot: 700 });
  });

  it('stays consistent when several sad faces are processed at once', async () => {
    const ids = await Promise.all(
      Array.from({ length: 6 }, async () => {
        const id = randomUUID();
        await db.doc(`${F()}/sadEvents/${id}`).set({ childId: 'naomi', localDate: '2026-11-22', createdAt: FieldValue.serverTimestamp(), createdBy: 'mom' });
        return id;
      }),
    );
    await Promise.all(ids.map((id) => applySadEvent(db, fid, id)));
    expect(await week('2026-11-22')).toMatchObject({ count: 6, consequencesActive: 2 });
    expect(await consequences()).toHaveLength(2);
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

describe('weekly payout (Sunday–Thursday, paid Friday)', () => {
  it('pays proportionally and records a weekly money entry', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) await markDone('naomi', d, 'naomi-rooms');
    await markDone('naomi', '2026-11-24', 'naomi-rooms', false); // corrected to not done → 4 / 5
    await markDone('naomi', '2026-11-27', 'naomi-rooms'); // Friday: a day off, never counts
    await markDone('naomi', '2026-11-20', 'naomi-rooms'); // previous Friday: outside the period

    const { id, result } = await requestPayout('naomi');
    expect(result).toBe('paid');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({
      status: 'paid',
      periodStart: '2026-11-22',
      periodEnd: '2026-11-26',
      expected: 5,
      completed: 4,
      amountAgorot: 1600,
    });
    expect(await summary()).toMatchObject({ moneyAgorot: 1600, paidThrough: '2026-11-26' });
    expect((await db.doc(`${F()}/moneyEntries/weekly_${id}`).get()).data()).toMatchObject({ type: 'weekly', amount: 1600, status: 'applied', balanceAfter: 1600 });
  });

  it('gives Arbel the full 20 ILS for 10 of 10 tasks', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) {
      await markDone('arbel', d, 'arbel-dishwasher');
      await markDone('arbel', d, 'arbel-playroom');
    }
    await requestPayout('arbel');
    expect(await summary('arbel')).toMatchObject({ moneyAgorot: 2000 });
  });

  it('removes excused days from the expected total', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS.slice(1)) await markDone('naomi', d, 'naomi-rooms');
    await db.doc(`${F()}/excusedDays/naomi_2026-11-22`).set({ childId: 'naomi', date: '2026-11-22', excused: true });
    const { id } = await requestPayout('naomi');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ expected: 4, completed: 4, amountAgorot: 2000 });
  });

  it('pays the full amount when the whole week is excused (vacation)', async () => {
    await seedTasks();
    for (const d of PERIOD_DAYS) await db.doc(`${F()}/excusedDays/naomi_${d}`).set({ childId: 'naomi', date: d, excused: true });
    const { id } = await requestPayout('naomi');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ expected: 0, completed: 0, amountAgorot: 2000 });
    expect(await summary()).toMatchObject({ moneyAgorot: 2000 });
  });

  it('keeps old schedules for old days after a task is edited', async () => {
    // Naomi's task ran every day until Tuesday; from Wednesday a new version runs only on Thursday.
    await db.doc(`${F()}/tasks/naomi-rooms`).set({ childId: 'naomi', days: [0, 1, 2, 3, 4], startDate: '2026-11-01', endDate: '2026-11-24' });
    await db.doc(`${F()}/tasks/naomi-rooms-v2`).set({ childId: 'naomi', days: [4], startDate: '2026-11-25', endDate: null });
    for (const d of ['2026-11-22', '2026-11-23', '2026-11-24']) await markDone('naomi', d, 'naomi-rooms');
    await markDone('naomi', '2026-11-26', 'naomi-rooms-v2');
    const { id } = await requestPayout('naomi');
    expect((await db.doc(`${F()}/weeklyPayouts/${id}`).get()).data()).toMatchObject({ expected: 4, completed: 4, amountAgorot: 2000 });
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
